Feature: Screen sharing
  Shared screens take the spotlight automatically, everyone can see who is presenting,
  and the presenter has pause and stop controls.

  Scenario: A remote share takes the spotlight and hands it back when it ends
    Given I start a meeting with the "pair" scenario
    Then the layout mode is "grid"
    When "Ada Lovelace" starts sharing their screen
    Then the layout mode is "spotlight"
    And the shared screen is in the spotlight
    And the presenter banner says "Ada Lovelace is presenting"
    And I see 3 tiles on the stage
    When the remote screen share stops
    Then the layout mode is "grid"
    And there is no presenter banner
    And I see 2 tiles on the stage

  Scenario: A user pin is not overridden by a new share, and unpinning hands over to the share
    Given I start a meeting with the "pair" scenario
    When I pin the tile named "Ada Lovelace"
    And "Ada Lovelace" starts sharing their screen
    Then the spotlight shows "Ada Lovelace"
    And the filmstrip has 2 tiles
    And the presenter banner says "Ada Lovelace is presenting"
    When I click "Show screen" in the presenter banner
    Then the shared screen is in the spotlight
    And the spotlight tile is marked pinned

  Scenario: Sharing my own screen, pausing and stopping
    Given I start a meeting with the "pair" scenario
    Then the share button says "Share screen"
    When I click the share button
    Then the share button says "Stop sharing"
    And the presenter banner says "You're presenting your screen"
    And the shared screen is in the spotlight
    When I click "Pause" in the presenter banner
    Then the presenter banner says "Your screen share is paused"
    And the shared screen shows a paused overlay
    When I click "Resume" in the presenter banner
    Then the presenter banner says "You're presenting your screen"
    When I click "Stop sharing" in the presenter banner
    Then the share button says "Share screen"
    And there is no presenter banner
    And the layout mode is "grid"

  Scenario: A denied picker is explained instead of failing silently
    Given I start a meeting with the "denied" scenario
    When I click the share button
    Then I see a share notice saying "cancelled or blocked"
    And the share button says "Share screen"
    When I dismiss the share notice
    Then there is no share notice
