Feature: Renaming yourself mid-call
  Your name is editable wherever you see it: on your tile and in the People panel.

  Scenario: Rename from your own tile
    Given I start a meeting with the "pair" scenario
    When I click my name on my tile
    And I enter the display name "Captain Picard" and save
    Then I see a tile named "Captain Picard"
    And the layout mode is "grid"
    When I open the people panel
    Then the people panel lists "Captain Picard (You)"

  Scenario: Rename from the People panel
    Given I start a meeting with the "pair" scenario
    When I open the people panel
    And I click my name in the people panel
    And I enter the display name "Number One" and save
    Then the people panel lists "Number One (You)"
    And I see a tile named "Number One"
