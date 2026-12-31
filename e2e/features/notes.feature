Feature: Live captions and AI meeting notes
  Anyone can turn on live transcription for the whole meeting; the transcript builds
  in the Notes panel and can be summarized into notes.

  Scenario: Turning on captions shows them to everyone and builds a transcript
    Given I start a meeting with the "pair" scenario
    When I open the notes panel
    Then the transcript is empty
    When I turn live captions on
    Then everyone sees the live transcription badge
    And the captions bar is hidden
    When "Ada Lovelace" says "Hello everyone, thanks for joining today."
    Then the transcript lists "Ada Lovelace" saying "Hello everyone, thanks for joining today."
    When I show captions
    Then the captions show "Hello everyone, thanks for joining today."
    When I hide captions
    Then the captions bar is hidden
    When I say "Let's ship on Friday."
    Then the transcript lists "You" saying "Let's ship on Friday."
    When I turn live captions off
    Then there is no live transcription badge

  Scenario: Someone else turning on transcription is visible to me
    Given I start a meeting with the "pair" scenario
    When another participant turns live transcription on
    Then everyone sees the live transcription badge
    And the captions bar is hidden
    When I show captions
    Then the captions bar is listening

  Scenario: Showing captions is remembered on this device
    Given I start a meeting with the "pair" scenario
    When another participant turns live transcription on
    And I show captions
    Then the captions bar is listening
    When I open the deep link for meeting "again-room"
    And another participant turns live transcription on
    Then the captions bar is listening

  Scenario: Generating notes from the transcript
    Given I start a meeting with the "pair" scenario
    When I open the notes panel
    Then the generate notes button is disabled
    When I turn live captions on
    And "Ada Lovelace" says "We decided to ship screen sharing on Friday."
    And I generate notes
    Then the notes contain "Summary"
    And the notes contain "Ada Lovelace"
    And the notes offer Copy and Download

  Scenario: Captions that cannot start explain why
    Given I start a meeting with the "nocaptions" scenario
    When I open the notes panel
    And I turn live captions on
    Then the captions error says "not available"
    And there is no live transcription badge
