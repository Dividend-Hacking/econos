/**
 * BankingSystem - Gold Standard Banking
 *
 * In this gold-standard economy, banks serve as:
 * - Gold → Money converters ($100 per ounce of gold)
 * - Deposit holders for participant savings
 * - Loan issuers (creating credit money)
 *
 * CRITICAL: Gold conversion is the PRIMARY way money enters the economy.
 * Participants find gold while mining → deposit at bank → receive $100.
 *
 * Key mechanics:
 * - Gold deposits create $100 per unit (money creation)
 * - Fractional reserve lending (secondary money creation)
 * - Loan repayment destroys money
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import { WalletComponent, InventoryComponent } from '@/lib/entities/base/Component';

/**
 * Gold to money conversion rate.
 * This is the foundation of the gold standard.
 */
const GOLD_TO_MONEY_RATE = 100;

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

  /** Total gold held by the banking system */
  private goldReserves: number = 0;

  update(tick: Tick): void {
    // FIRST: Convert gold to money (PRIMARY money creation)
    this.processGoldDeposits(tick);

    // Process cash deposits (participants with excess cash)
    this.processDeposits(tick);

    // Process interest payments
    this.processInterest(tick);

    // Process loan applications
    this.processLoanApplications(tick);

    // Process loan repayments
    this.processLoanRepayments(tick);
  }

  /**
   * Converts gold to money for participants.
   * This is the PRIMARY way money enters the economy.
   * Participants with gold can exchange it for $100 per ounce.
   */
  private processGoldDeposits(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
      const wallet = participant.getComponent<WalletComponent>('WALLET');

      if (!inventory || !wallet) continue;

      // Check if participant has gold
      const goldAmount = inventory.getQuantity('Gold');
      if (goldAmount < 1) continue;

      // Convert all gold to money
      const goldToConvert = Math.floor(goldAmount); // Whole units only
      if (goldToConvert < 1) continue;

      // Remove gold from participant
      inventory.remove('Gold', goldToConvert);

      // Add gold to bank reserves
      this.goldReserves += goldToConvert;

      // Give participant money
      const moneyAmount = goldToConvert * GOLD_TO_MONEY_RATE;
      wallet.deposit(moneyAmount);

      // Emit events
      this.engine.eventBus.emit('GOLD_EXCHANGED', tick, {
        sourceEntityId: participant.id,
        data: {
          goldAmount: goldToConvert,
          moneyReceived: moneyAmount,
          rate: GOLD_TO_MONEY_RATE,
        },
      });

      // This is money CREATION - gold standard style
      this.engine.eventBus.emit('MONEY_CREATED', tick, {
        data: {
          amount: moneyAmount,
          source: 'GOLD_DEPOSIT',
          goldBacking: goldToConvert,
        },
      });
    }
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

  /**
   * Gets total gold reserves held by the banking system.
   */
  getGoldReserves(): number {
    return this.goldReserves;
  }
}
