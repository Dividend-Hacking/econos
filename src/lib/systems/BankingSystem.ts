/**
 * BankingSystem - Deposits, Loans, and Interest
 *
 * This system manages the commercial banking sector:
 * - Accept deposits from participants
 * - Make loans to participants
 * - Pay interest on deposits
 * - Collect interest on loans
 *
 * Key mechanic: Fractional reserve banking
 * - Banks can lend up to (1 - reserveRatio) of deposits
 * - Lending creates new money in the economy
 * - Loan repayment destroys money
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import { WalletComponent } from '@/lib/entities/base/Component';

export class BankingSystem implements System {
  readonly name = 'BankingSystem';
  readonly priority = SYSTEM_PRIORITIES.BANKING;

  private engine!: SimulationEngine;

  /** Total deposits in the banking system */
  private totalDeposits: number = 0;

  /** Total loans outstanding */
  private totalLoans: number = 0;

  /** Individual deposit records */
  private deposits: Map<string, number> = new Map();

  /** Individual loan records */
  private loans: Map<string, { principal: number; remaining: number; rate: number }> = new Map();

  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  update(tick: Tick): void {
    // Process deposits (participants with excess cash)
    this.processDeposits(tick);

    // Process interest payments
    this.processInterest(tick);

    // Process loan applications
    this.processLoanApplications(tick);

    // Process loan repayments
    this.processLoanRepayments(tick);
  }

  /**
   * Processes deposits from participants with excess cash.
   */
  private processDeposits(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const wallet = participant.getComponent<WalletComponent>('WALLET');
      if (!wallet) continue;

      // Deposit excess cash above a threshold
      const threshold = 500;
      const depositAmount = Math.max(0, wallet.balance - threshold) * 0.5;

      if (depositAmount > 10) {
        wallet.withdraw(depositAmount);

        const currentDeposit = this.deposits.get(participant.id) || 0;
        this.deposits.set(participant.id, currentDeposit + depositAmount);
        this.totalDeposits += depositAmount;

        this.engine.eventBus.emit('DEPOSIT', tick, {
          sourceEntityId: participant.id,
          data: { amount: depositAmount, totalDeposits: currentDeposit + depositAmount },
        });
      }
    }
  }

  /**
   * Pays interest on deposits.
   */
  private processInterest(tick: Tick): void {
    const rate = this.engine.config.banking.depositInterestRate / 365; // Daily rate

    for (const [participantId, depositAmount] of this.deposits) {
      const interest = depositAmount * rate;
      if (interest < 0.01) continue;

      // Add interest to deposit
      this.deposits.set(participantId, depositAmount + interest);
      this.totalDeposits += interest;

      this.engine.eventBus.emit('INTEREST_PAID', tick, {
        targetEntityId: participantId,
        data: { amount: interest, type: 'DEPOSIT' },
      });
    }
  }

  /**
   * Processes loan applications from participants.
   */
  private processLoanApplications(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      // Check if already has a loan
      if (this.loans.has(participant.id)) continue;

      const wallet = participant.getComponent<WalletComponent>('WALLET');
      if (!wallet) continue;

      // Low on cash? Consider a loan
      if (wallet.balance < 100 && this.engine.random.chance(0.05)) {
        const loanAmount = 500;

        // Check if bank can lend (simplified reserve check)
        const availableToLend = this.totalDeposits * (1 - this.engine.config.banking.reserveRatio);
        if (this.totalLoans + loanAmount > availableToLend) continue;

        // Issue loan
        wallet.deposit(loanAmount);
        this.loans.set(participant.id, {
          principal: loanAmount,
          remaining: loanAmount,
          rate: this.engine.config.banking.loanInterestRate,
        });
        this.totalLoans += loanAmount;

        this.engine.eventBus.emit('LOAN_ISSUED', tick, {
          targetEntityId: participant.id,
          data: { amount: loanAmount, rate: this.engine.config.banking.loanInterestRate },
        });

        // Money creation event
        this.engine.eventBus.emit('MONEY_CREATED', tick, {
          data: { amount: loanAmount, source: 'LENDING' },
        });
      }
    }
  }

  /**
   * Processes loan repayments.
   */
  private processLoanRepayments(tick: Tick): void {
    const loanRate = this.engine.config.banking.loanInterestRate / 365;

    for (const [participantId, loan] of this.loans) {
      const participant = this.engine.entityManager.get(participantId);
      if (!participant) continue;

      const wallet = participant.getComponent<WalletComponent>('WALLET');
      if (!wallet) continue;

      // Add interest to remaining
      const interest = loan.remaining * loanRate;
      loan.remaining += interest;

      // Calculate payment (10% of balance or remaining, whichever is less)
      const payment = Math.min(wallet.balance * 0.1, loan.remaining);

      if (payment > 0) {
        wallet.withdraw(payment);
        loan.remaining -= payment;
        this.totalLoans -= payment;

        // Money destruction (repayment destroys money)
        this.engine.eventBus.emit('MONEY_DESTROYED', tick, {
          data: { amount: payment, source: 'LOAN_REPAYMENT' },
        });

        // Check if loan is fully repaid
        if (loan.remaining <= 0.01) {
          this.loans.delete(participantId);

          this.engine.eventBus.emit('LOAN_REPAID', tick, {
            sourceEntityId: participantId,
            data: { originalPrincipal: loan.principal },
          });
        }
      }
    }
  }

  /**
   * Gets total deposits.
   */
  getTotalDeposits(): number {
    return this.totalDeposits;
  }

  /**
   * Gets total loans outstanding.
   */
  getTotalLoans(): number {
    return this.totalLoans;
  }

  /**
   * Gets the loan-to-deposit ratio.
   */
  getLoanToDepositRatio(): number {
    if (this.totalDeposits === 0) return 0;
    return this.totalLoans / this.totalDeposits;
  }
}
