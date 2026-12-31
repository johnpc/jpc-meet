Feature: Arranging and resizing video tiles
  Participants can pin, reorder and resize tiles; the layout is one explicit state machine.

  Scenario: Everyone fits on screen in grid mode
    Given I start a meeting with the "crowd" scenario
    Then I see 7 tiles on the stage
    And the layout mode is "grid"
    And every tile is fully visible

  Scenario: Pinning a tile moves it to the spotlight and unpinning restores the grid
    Given I start a meeting with the "crowd" scenario
    When I pin the tile named "Grace Hopper"
    Then the layout mode is "spotlight"
    And the spotlight shows "Grace Hopper"
    And the filmstrip has 6 tiles
    When I unpin the spotlight tile
    Then the layout mode is "grid"

  @desktop-only
  Scenario: Hidden filmstrip participants are counted, not silently cut off
    Given I start a meeting with the "crowd" scenario
    When I pin the tile named "Grace Hopper"
    Then the filmstrip overflow chip shows hidden participants

  Scenario: Double-clicking a tile pins it
    Given I start a meeting with the "pair" scenario
    When I double-click the tile named "Ada Lovelace"
    Then the spotlight shows "Ada Lovelace"

  Scenario: Reordering with the move buttons
    Given I start a meeting with the "solo" scenario
    When "Ada Lovelace" joins the meeting with video
    And "Grace Hopper" joins the meeting with video
    And I move the tile named "Grace Hopper" earlier
    Then the tile order is "Test Pilot, Grace Hopper, Ada Lovelace"
    When I move the tile named "Grace Hopper" earlier
    Then the tile order is "Grace Hopper, Test Pilot, Ada Lovelace"
    When I move the tile named "Grace Hopper" later
    Then the tile order is "Test Pilot, Grace Hopper, Ada Lovelace"

  Scenario: Reordering with the keyboard
    Given I start a meeting with the "pair" scenario
    When I focus the tile named "Ada Lovelace" and press "ArrowLeft"
    Then the tile order is "Ada Lovelace, Test Pilot"
    When I focus the tile named "Ada Lovelace" and press "Enter"
    Then the spotlight shows "Ada Lovelace"

  @desktop-only
  Scenario: Reordering by drag and drop
    Given I start a meeting with the "crowd" scenario
    When I drag the tile named "Alan Turing" onto the tile named "Ada Lovelace"
    Then the tile order is "Test Pilot, Alan Turing, Ada Lovelace, Grace Hopper, Linus Torvalds, Margaret Hamilton, Katherine Johnson"

  @desktop-only
  Scenario: Tile size presets change the grid density and persist
    Given I start a meeting with the "crowd" scenario
    When I set the tile size to "Small tiles"
    Then the grid has at least 5 columns
    When I set the tile size to "Large tiles"
    Then the grid has 2 columns
    When I reload the page and rejoin the "crowd" scenario
    Then the tile size "Large tiles" is selected

  Scenario: Switching modes from the toolbar
    Given I start a meeting with the "pair" scenario
    When I switch the layout to "Spotlight"
    Then the layout mode is "spotlight"
    And the filmstrip has 1 tiles
    When I switch the layout to "Grid"
    Then the layout mode is "grid"

  Scenario: Resizing the filmstrip with the keyboard
    Given I start a meeting with the "pair" scenario
    When I switch the layout to "Spotlight"
    Then the filmstrip ratio is 22 percent
    When I grow the filmstrip with the keyboard 3 times
    Then the filmstrip ratio is 28 percent

  @desktop-only
  Scenario: Resizing the filmstrip by dragging
    Given I start a meeting with the "pair" scenario
    When I switch the layout to "Spotlight"
    And I drag the filmstrip splitter 200 pixels toward the stage
    Then the filmstrip ratio is greater than 30 percent

  Scenario: The speaking ring lights up and the spotlight follows the speaker
    Given I start a meeting with the "crowd" scenario
    When I switch the layout to "Spotlight"
    And "Grace Hopper" starts speaking
    Then the tile named "Grace Hopper" shows the speaking ring
    And the spotlight shows "Grace Hopper"
    And the spotlight follows the speaker
    When "Grace Hopper" stops speaking
    And "Linus Torvalds" starts speaking
    Then the spotlight shows "Linus Torvalds"
    And the tile named "Grace Hopper" does not show the speaking ring
    When I pin the tile named "Ada Lovelace"
    And "Margaret Hamilton" starts speaking
    Then the spotlight shows "Ada Lovelace"
    And the spotlight is pinned
