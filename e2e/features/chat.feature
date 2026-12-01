Feature: Chat
  Messages are sent over the meeting data channel; unread counts live in the panels state.

  Scenario: Sending a message
    Given I start a meeting with the "pair" scenario
    When I open the chat panel
    And I send the chat message "Hello from the test"
    Then the chat shows "Hello from the test"

  Scenario: Unread counter while the panel is closed
    Given I start a meeting with the "pair" scenario
    When "Ada Lovelace" sends the chat message "Are you there?"
    Then the chat button shows 1 unread
    When I open the chat panel
    Then the chat shows "Are you there?"
