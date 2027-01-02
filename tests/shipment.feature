Feature: One shipment, two visits
  A remembered act of help can outlive its cargo, job and location.

  # tests/shipment-touch.mjs, tests/shipment-study.mjs
  Scenario: Bring the fruit back and meet the worker who put it away
    Given an independent garden at the ruts with a paid fruit dispatch
    When the pair cut the chain, take the crate and go around the tree
    And Pip steadies Brin while Brin can perceive the contact
    And I close the tab after delivery and reopen the save offline
    Then the farm sign leads back to the marked household
    And the household names the worker who stored that same lot
    And Brin can steady Pip with a different object without another command

  # engine/support-test.c, tests/shipment-study.mjs
  Scenario Outline: A later opportunity with a different object
    Given the same first catch and the same opportunity on the next visit
    When the <intervention> condition is restored from a save
    Then the recipient retains <memory> impression of the first helper
    And the second contact in the matched farm window is <result>
    Examples:
      | intervention     | memory | result                   |
      | witnessed        | one    | linked to the first grip |
      | screened         | no     | absent                   |
      | recall disabled  | one    | absent                   |

  # engine/consign-test.c, tests/consign-coverage.mjs
  Scenario: A mark follows a real unit of food away from the camp
    Given a visitor hands fruit to a worker in any county
    When the visitor travels elsewhere and restores the garden
    Then the unrelated household cannot claim that mark
    And the original farm retains the courier, recipient and disposition
    And returning alone transfers no additional fruit

  # tests/shipment-study.mjs
  Scenario: Both couriers still have to reach one another
    Given Brin helped Pip with a waybill and the job was settled
    When Brin takes a different job after a restore
    Then Pip can approach earlier when he remembers what happened
    And every condition requires free paws and the same physical reach

  # tests/dawn-boundary.mjs
  Scenario: A dawn does not pay for the same shift twice
    Given two fresh copies of a farm with the same detailed work
    When one visit ends just before dawn and one ends just after it
    Then their transaction and encounter counts agree on reentry
