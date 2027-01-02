@proposal @clatter_yard
Feature: Protect a shipment while a living road remains open
  Pip and Brin can walk past, intervene or leave a load behind.
  The recipient, crew and colony have to live with the result.

  Background:
    Given an ordinary garden with its market open
    And an eligible detour on the first outgoing trail at County 921 Farm 4
    And a funded crew of three and a colony of three broods of eight
    And one dispatched fruit lot that belongs to no letter, job or relief order

  @road
  Scenario: The pair can ignore the whole yard
    Given the pair has no move XP and no bag contents
    When the pair follows the trail without touching a camp object
    Then the pair reaches the same next farm as the unobstructed control
    And the leg count advances exactly once
    And the pair neither enters combat nor loses a campaign opportunity
    And the crew remains free to finish its job

  @road @save
  Scenario: A detour cannot shorten the road
    Given Stop at next farm was set before entering the yard
    When the pair leaves the trail to approach the strap
    And the garden is restored while both monsters are away from the trail
    And the pair returns to the ruts
    Then travel resumes from the stored samples in the same order
    And the stop request, prior farm and room memories survive
    And no arrival, letter step or leg has been credited by rejoining

  @road @save
  Scenario: The same broken chain on the return leg
    Given the striker has fallen and the crew has not repaired it
    When the pair reaches the next farm and takes Previous farm
    Then the original physical yard has the same identity and fallen striker
    And the approach is taken from the reverse path
    And no duplicate shipment, crew, brood or payout exists

  @road
  Scenario: Unsuitable ground does not acquire a second copy
    Given a candidate at the outbound midpoint of Farm 4 in County 85
    And the site requires both approaches within two metres
    When the candidate is checked against the reverse path
    Then this midpoint is rejected before paying or placing a crew
    And the leg remains traversable even if no candidate qualifies

  @control
  Scenario: A lift is possible on the first visit
    Given the pair has no move XP and no spare fruit
    When one partner releases a grip to sweep the striker
    And both carry the load along the longer path around the short fence
    Then the transfer is possible without a double jump, dive or barter
    And both monsters remain independently able to decline a lift

  @control
  Scenario Outline: Old touches have no effect
    Given a pointer is held over an exposed fruit
    When <change> occurs before release
    Then there is no lure, spend, accidental jump or shove
    Examples:
      | change                      |
      | a pointer cancellation       |
      | a different camp generation  |
      | an ownership revision change |
      | a mobile app suspension      |

  @perception
  Scenario Outline: A signal has a physical source
    Given the lookout tries to strike the plowshare
    And the striker is <state>
    And there is no other source of noise or scent
    When the swing ends
    Then the number of iron pulses is <count>
    And no brood responds before a pulse or relay reaches it
    Examples:
      | state    | count |
      | attached | 1     |
      | detached | 0     |

  @perception
  Scenario: A lure can redirect the same animals that threatened the pair
    Given two equally hungry broods with a clear path to one owned fruit
    And only one brood is inside the downwind plume
    When the player throws the fruit and the first brood takes it
    Then a single fruit leaves the bag
    And only the exposed brood initially investigates by scent
    And the plume decays once its source is gone
    And reversing the wind in a matched run changes the initial investigator

  @contacts
  Scenario: A missed charge can hit a collector
    Given a ram has completed its warning with a collector behind the intended target
    When the targeted partner moves clear after aim locks
    Then the ram continues along its committed line
    And the collector can be struck once by this charge
    And a solid hurdle inserted before the collector stops the same charge

  @contacts
  Scenario: Space to recover in a crowd
    Given a shove has already put the carrier off balance
    When a clean hit breaks one grip
    Then the load has one physical pose and at most one remaining grip
    And no further stagger is applied to that victim for 60 motors
    And a single sweep can affect each victim at most once
    And XP is bounded by the move result regardless of the crowd size

  @escape
  Scenario: The pair can lose the load without losing the garden
    Given a movable cart blocks the gate and both partners are shaken
    When they abandon the load
    Then both partners can reach the protected shoulder without defeating the colony
    And no personal item is taken
    And the abandoned load has exactly one recorded position or subsequent custodian
    And the pair can continue the route

  @economy
  Scenario Outline: Claiming the load twice is impossible
    Given the dispatched lot has reached <outcome>
    When the last accepted transfer is repeated after a reload and an accelerated dawn
    Then exactly one settlement exists for the shipment
    And all source, destination, consumption and escrow balances reconcile
    And no letter, job, relief or market freight credit is granted
    Examples:
      | outcome              |
      | the recipient        |
      | the holder           |
      | consumption by a ram |

  @economy
  Scenario: A hungry household alone cannot cause an ambush
    Given a new candidate with a hungry neighbour and no funded claim
    When the next market dawn is processed
    Then no collection crew is created there
    And no meal, household shipment or wage is debited for that candidate

  @population
  Scenario: A column crosses the leg boundary during a reversal
    Given 192 distinct members and a local capacity of 96
    When the pair reverses direction while the head departs and the tail approaches
    Then each member has exactly one physical or travelling record
    And the local count never exceeds capacity
    And no member appears inside an occupied or committed contact
    And no member reaches the next leg before its travel time
    And an active carrier retains both identity and load

  @determinism @save
  Scenario: Mid-attack persistence and replay
    Given a trace with a pickup, a charge and a dawn
    When a checkpoint between warning and impact is resumed on native FTLC and browser Wasm
    Then targets, warnings, impacts, holdings and replay records match the uninterrupted trace
    And switching rendering quality changes no decision or timing
    And hiding the app grants no extra travel or attack time

  @mobile
  Scenario Outline: Every damaging commitment is readable with sound off
    Given <size> local rattlebacks in dust with sound and camera shake disabled
    When the pair splits at a gate during an attack
    Then the attacker, target and direction remain visible for at least 54 motors before impact
    And the escape opening remains readable during the gesture
    And at most <ceiling> damaging commitments target the pair at once
    And no partner is targeted by two commitments at once
    Examples:
      | size | ceiling |
      | 24   | 1       |
      | 48   | 2       |
      | 96   | 2       |
