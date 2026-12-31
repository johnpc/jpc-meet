Feature: Landing page
  The front door: start a new meeting or join one by PIN.

  Scenario: Page loads with meeting controls
    Given I am on the landing page
    Then I should see a "Start Meeting" button
    And I should see a meeting PIN input
    And I should see a name input

  Scenario: Cannot join without a name
    Given I am on the landing page
    When I clear the name input
    And I click "Start Meeting"
    Then I should see a validation error

  Scenario: Rejects a malformed meeting PIN
    Given I am on the landing page
    When I enter the meeting PIN "bad pin!"
    And I click "Join Meeting"
    Then I should see the error "Invalid meeting PIN"

  Scenario: Shows the backend error when a meeting cannot be joined
    Given I am on the landing page with the "joinfail" scenario
    When I click "Start Meeting"
    Then I should see the error "could not be found"

  @touch-only
  Scenario: Scanning the QR code on the TV joins that meeting
    Given I am on the landing page
    When I click "Scan QR code"
    Then I should see the QR scanner
    When the camera sees the TV's QR code
    Then I am in the meeting
    And the URL path is "/tv-room-42"

  @touch-only
  Scenario: The scanner can be dismissed
    Given I am on the landing page with the "joinfail" scenario
    When I click "Scan QR code"
    And I click "Cancel"
    Then I should not see the QR scanner

  @desktop-only
  Scenario: Desktop browsers type the PIN instead of scanning
    Given I am on the landing page
    Then I should not see a "Scan QR code" button

  Scenario: Recently joined meetings can be rejoined with one tap, newest first
    Given I start a meeting with the "pair" scenario
    When I leave the meeting
    And I click "Back to home"
    Then the landing page is shown
    And the recent meetings list shows the meeting PIN from the URL I just left
    When I open the deep link for meeting "second-room"
    And I leave the meeting
    And I click "Back to home"
    Then the recent meetings list is ordered "second-room" then the first meeting
    When I tap the first recent meeting
    Then I am in the meeting
    And the URL path is "/second-room"

  Scenario: A recent meeting can be removed
    Given I open the deep link for meeting "forget-me"
    When I leave the meeting
    And I click "Back to home"
    And I remove "forget-me" from recent meetings
    Then the recent meetings list is not shown
