Feature: Meeting lifecycle
  Joining, leaving, ending and reconnecting are explicit states with their own screens.

  Scenario: Starting a meeting shows me and the other participant
    Given I start a meeting with the "pair" scenario
    Then I see 2 tiles on the stage
    And I see a tile named "Ada Lovelace"
    And the URL contains the meeting PIN
    When I open the people panel
    Then the people panel lists "Ada Lovelace"
    And the people panel shows the meeting PIN from the URL

  Scenario: Deep links join straight away
    Given I open the deep link for meeting "demo-room-1"
    Then I am in the meeting
    And the URL path is "/demo-room-1"

  Scenario: People joining and leaving update the stage
    Given I start a meeting with the "solo" scenario
    Then I see 1 tiles on the stage
    When "Grace Hopper" joins the meeting with video
    And "Linus Torvalds" joins the meeting without video
    Then I see 3 tiles on the stage
    And the tile named "Linus Torvalds" shows an avatar
    And the tile named "Grace Hopper" shows video
    When "Grace Hopper" turns their camera off
    Then the tile named "Grace Hopper" shows an avatar
    When "Grace Hopper" leaves the meeting
    Then I do not see a tile named "Grace Hopper"

  Scenario: Leaving shows a rejoin screen
    Given I start a meeting with the "pair" scenario
    When I leave the meeting
    Then I see the left screen saying "You left the meeting"
    When I click "Rejoin"
    Then I am in the meeting

  Scenario: The host ending the meeting is explained, with no rejoin
    Given I start a meeting with the "pair" scenario
    When the meeting ends
    Then I see the left screen saying "The meeting has ended"
    When I click "Back to home"
    Then the landing page is shown
    And the URL path is "/"

  Scenario: Reconnecting is shown as a banner, not a disconnect
    Given I start a meeting with the "pair" scenario
    When the connection drops to "reconnecting"
    Then I see a reconnecting banner
    And I am in the meeting
    When the connection drops to "connected"
    Then I do not see a reconnecting banner

  Scenario: Losing the connection shows a recovery screen
    Given I start a meeting with the "pair" scenario
    When the connection drops to "failed"
    Then I see the left screen saying "Connection lost"
