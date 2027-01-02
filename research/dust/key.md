# The second key

*Proposed character and encounter rules. The current simulation has no bank agent, ownership ledger or decision to refuse witnessed hunger.*

**Give the bank’s receiver, Nell Rusk, the second key.** She is a long, winter-thin marten. She warms the brass key in her palm before she puts it into a cold lock. There is a white patch on the inside of her sleeve where she wipes chalk off the scale. She made that patch cutting down the same flour sacks the kitchen uses.

Nell travels with an empty wagon. What she buys from a farm in trouble is first call on its next load. When another owner fails, she can hold the right to release a bin without ever carrying a sack home. Her strongest position would be a town where she controls the last two routes to one kitchen. The survey makes 961 and 921 a good place to test it. On their current rules a full till already explains a blocked sale. First give that store a way to make change.

## What the player can see

The line at the kitchen gets shorter each time the ladle strikes the bottom. Ada takes a sack upstairs. A red thread snags on a nail. Later that spring, the first green row begins below that window. That sack was seed.

At the freight door Moth knocks twice on a car marked empty. The sound is flat. She rubs the chalk away. Oil tins catch the evening light. There has to be a way to follow whoever marked the car.

At the next bin, a family offers the going price. Nell looks into the child's empty pail. Her paw comes down on the key. If she expects that waiting will buy her the family's next load, she can send them home. A cart with the bank's stamped iron wheel can still leave the yard. The second rut beside it is the same width as the first.

These images should be possible outcomes of a transaction. Omit the gesture if the creature was away, the wagon was full, the claim was protected or the route was closed.

## The decision behind the lock

Track one physical lot, its owner, custodian, protected amount, outstanding claim, release authority and destination. Do not add pledged stock twice. Reconcile ownership and reservations before counting a free lot. A hidden stockpile can be innocent. Market power means control of feasible alternatives, including routes held under different names.

An actor must be present and perceive the request. Compare feasible actions using the actor's ordinary goals, including income, household reserves, obligations, fear of the next storm, trust and future claims. Store the terms offered, who was there, the best feasible release, the chosen action and what changed hands later. A witness can remember only what was visible. Test the reason offline by replaying the same state with one incentive removed.

Either monster can carry a meal now. Either can also haul the second wagon, restore the competing pump, or hold open the scale while the owner brings back the duplicate ticket. Carrying aid costs time and stock. A competing route can reduce the price while cutting another team's earnings. Let those costs persist. When Pip and Brin return, show whose wheels still turn, which feeder is out of repair and who pulls an extra stool up to the table. Keep the tally out of the game.

## Acceptance experiments

```gherkin
Feature: Evidence at the freight door
  Scenario: A full till
    Given a seller with a full till beside a hungry buyer who can pay
    When the ordinary route cannot settle
    Then no witness remembers a voluntary refusal
    And replaying with change available isolates the settlement constraint

  Scenario: A protected planting
    Given the only remaining lot is pledged seed
    When a household asks for food
    Then neither a food transfer nor a free surplus is recorded
    And the seed can be accounted for at sowing

  Scenario: The price of waiting
    Given an authorized holder sees a hungry neighbor offer the going rate
    And a free lot and open route can deliver before supper
    When the holder declines and later obtains a claim on the next harvest
    Then preserve the offer, the refusal, the gain and each actual witness
    And replay without the expected gain to test whether the choice changes

  Scenario: The second road
    Given the same owner controls both available release rights
    When either monster restores an independent carrier
    Then compare deliveries, meals, prices and the next harvest to the same save
    And verify every lot and coin has exactly one destination
```
