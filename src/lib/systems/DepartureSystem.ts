/**
 * DepartureSystem - Voluntary Emigration Based on Population Crowding
 *
 * This system allows participants to voluntarily leave the economy when
 * population gets too crowded, implementing a natural population control mechanism.
 *
 * Key mechanics:
 * - Departure probability increases as population exceeds threshold (~400)
 * - Target equilibrium around 500 participants
 * - 50% departure tax goes to government treasury
 * - 50% of wealth is destroyed (taken with emigrant to new economy)
 * - Assets and inventory items are dropped at departure location
 * - Children (age 0-2) emigrate with their parents
 *
 * The system uses a sigmoid curve for departure probability to create smooth
 * transitions rather than sudden population crashes.
 *
 * Priority: 125 (after PopulationSystem:100, before ReproductionSystem:150)
 * This ensures deaths are processed first, and departures happen before births.
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { Entity } from '@/lib/entities/base/Entity';
import { SYSTEM_PRIORITIES } from './index';
import {
  WalletComponent,
  InventoryComponent,
  LifespanComponent,
  FamilyComponent,
  PositionComponent,
  DroppedItemComponent,
} from '@/lib/entities/base/Component';

/**
 * DepartureSystem class - manages voluntary emigration based on crowding.
 *
 * Uses sigmoid probability curve to smoothly increase departure likelihood
 * as population rises above threshold toward equilibrium target.
 */
export class DepartureSystem implements System {
  readonly name = 'DepartureSystem';
  readonly priority = SYSTEM_PRIORITIES.DEPARTURE;

  private engine!: SimulationEngine;

  // Population equilibrium configuration
  // Departures start at 80% of target and increase sharply around target
  private readonly EQUILIBRIUM_TARGET = 500;
  private readonly DEPARTURE_THRESHOLD = 400; // 80% of target
  private readonly MAX_DEPARTURE_RATE = 0.15; // 15% max per tick when overcrowded

  // Asset types that can be dropped when departing (same as death)
  private static readonly DROPPABLE_ASSETS = ['MiningAsset', 'FarmingAsset', 'WeaponAsset'];

  /**
   * Initializes the system with engine references.
   */
  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  /**
   * Updates the system for one tick.
   * Processes departures based on current population pressure.
   */
  update(tick: Tick): void {
    this.processDepartures(tick);
  }

  /**
   * Main departure processing loop.
   * Calculates departure probability based on population, then rolls for
   * each eligible participant to see if they choose to emigrate.
   */
  private processDepartures(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');
    const population = participants.length;

    // Calculate departure chance based on population pressure
    const departureChance = this.calculateDepartureChance(population);
    if (departureChance <= 0) return;

    // Process each eligible participant for potential departure
    for (const participant of participants) {
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      if (!lifespan) continue;

      // Only productive participants (age 3+) can choose to depart
      // Children cannot make this decision on their own
      if (!lifespan.isProductive()) continue;

      // Roll for departure - each participant has independent chance
      if (this.engine.random.next() < departureChance) {
        this.processParticipantDeparture(participant, tick);
      }
    }
  }

  /**
   * Calculates the probability of departure based on current population.
   *
   * Uses a sigmoid curve centered around the equilibrium target:
   * - Below threshold (400): 0% chance
   * - At equilibrium (500): moderate chance
   * - Above equilibrium: increasing chance up to MAX_DEPARTURE_RATE
   *
   * The sigmoid provides smooth transitions rather than sudden population crashes.
   *
   * @param population - Current number of participants
   * @returns Departure probability (0 to MAX_DEPARTURE_RATE)
   */
  private calculateDepartureChance(population: number): number {
    // No departures when population is below threshold
    if (population <= this.DEPARTURE_THRESHOLD) return 0;

    // Calculate how far above threshold we are
    const overage = population - this.DEPARTURE_THRESHOLD;
    const range = this.EQUILIBRIUM_TARGET - this.DEPARTURE_THRESHOLD; // 100
    const normalizedOverage = overage / range; // 0 at threshold, 1 at equilibrium, >1 above

    // Sigmoid curve: smooth S-shape transition
    // k controls steepness (6 gives a nice curve that's mostly flat until ~400,
    // then rises sharply through 500, then levels off)
    const k = 6;
    const sigmoid = 1 / (1 + Math.exp(-k * (normalizedOverage - 1)));

    return sigmoid * this.MAX_DEPARTURE_RATE;
  }

  /**
   * Processes a single participant's departure from the economy.
   *
   * Steps:
   * 1. Calculate and apply departure tax (50% to government)
   * 2. Destroy remaining wealth (emigrant takes it with them)
   * 3. Drop all assets at departure location
   * 4. Remove any children who emigrate with parent
   * 5. Queue participant for removal
   * 6. Emit DEPARTURE event
   *
   * @param participant - The participant entity departing
   * @param tick - Current simulation tick
   */
  private processParticipantDeparture(participant: Entity, tick: Tick): void {
    const wallet = participant.getComponent<WalletComponent>('WALLET');
    const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
    const family = participant.getComponent<FamilyComponent>('FAMILY');
    const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
    const position = participant.getComponent<PositionComponent>('POSITION');

    const wealth = wallet?.balance || 0;
    const taxRate = this.engine.config.government.departureTaxRate;

    // Calculate tax split: taxRate to government, rest destroyed
    const departureTax = wealth * taxRate;
    const destroyedWealth = wealth - departureTax;

    // Transfer tax to government treasury
    if (wealth > 0 && wallet) {
      const government = this.engine.entityManager.getByType('GOVERNMENT')[0];
      if (government) {
        const govWallet = government.getComponent<WalletComponent>('WALLET');
        if (govWallet) {
          // Withdraw all wealth from departing participant
          wallet.withdraw(wealth);
          // Deposit only the tax portion to government
          govWallet.deposit(departureTax);
          // Remaining wealth is destroyed (not deposited anywhere)
        }
      }
    }

    // Drop inventory items at departure location for others to pick up
    const itemsDropped: Record<string, number> = {};
    if (inventory && position) {
      this.dropAssets(participant.id, inventory, position, tick, itemsDropped);
    }

    // Handle children - they emigrate with their parent
    // This prevents an orphan surge from departures
    const childrenDeparted: string[] = [];
    if (family && family.childrenIds.length > 0) {
      for (const childId of family.childrenIds) {
        const child = this.engine.entityManager.get(childId);
        if (!child) continue;

        const childLifespan = child.getComponent<LifespanComponent>('LIFESPAN');
        // Only actual children (age 0-2) emigrate with parent
        // Young adults and older are independent
        if (childLifespan && childLifespan.getLifeStage() === 'CHILD') {
          childrenDeparted.push(childId);

          // Drop child's inventory items too
          const childInventory = child.getComponent<InventoryComponent>('INVENTORY');
          const childPosition = child.getComponent<PositionComponent>('POSITION');
          if (childInventory && childPosition) {
            this.dropAssets(childId, childInventory, childPosition, tick, {});
          }

          // Queue child for removal
          this.engine.entityManager.queueRemoval(childId);
        }
      }
    }

    // Queue parent for removal from simulation
    this.engine.entityManager.queueRemoval(participant.id);

    // Emit departure event for metrics and logging
    this.engine.eventBus.emit('DEPARTURE', tick, {
      sourceEntityId: participant.id,
      data: {
        age: lifespan?.age || 0,
        lifeStage: lifespan?.getLifeStage() || 'ADULT',
        wealth,
        departureTax,
        destroyedWealth,
        childrenDeparted,
        itemsDropped,
        reason: 'crowding',
      },
    });
  }

  /**
   * Drops assets at the specified position for other participants to pick up.
   * Creates DROPPED_ITEM entities that can be collected by DroppedItemSystem.
   *
   * @param participantId - ID of the departing participant
   * @param inventory - Participant's inventory component
   * @param position - Participant's position component
   * @param tick - Current simulation tick
   * @param itemsDropped - Record to track what was dropped (mutated)
   */
  private dropAssets(
    participantId: string,
    inventory: InventoryComponent,
    position: PositionComponent,
    tick: Tick,
    itemsDropped: Record<string, number>
  ): void {
    for (const assetType of DepartureSystem.DROPPABLE_ASSETS) {
      const quantity = inventory.getQuantity(assetType);
      if (quantity > 0) {
        // Create dropped item entity at departure position
        const droppedItem = new Entity(
          'DROPPED_ITEM',
          `dropped_${assetType}_${participantId}_${Date.now()}`
        );

        droppedItem.addComponent(
          new DroppedItemComponent(position.x, position.y, assetType, quantity, tick)
        );

        // Register with entity manager
        this.engine.entityManager.add(droppedItem);
        this.engine.entityManager.indexComponent(droppedItem.id, 'DROPPED_ITEM');

        // Track for event data
        itemsDropped[assetType] = quantity;

        // Emit drop event
        this.engine.eventBus.emit('ITEM_DROPPED', tick, {
          sourceEntityId: participantId,
          targetEntityId: droppedItem.id,
          data: {
            itemType: assetType,
            quantity,
            position: { x: position.x, y: position.y },
            reason: 'departure',
          },
        });
      }
    }
  }
}
