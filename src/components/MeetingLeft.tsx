import { Button, Flex, Heading, Text, useTheme, View } from "@aws-amplify/ui-react";
import { LEAVE_MESSAGES, type LeaveReason } from "../features/session/sessionMachine";

interface MeetingLeftProps {
  reason: LeaveReason;
  meetingId: string;
  onRejoin: () => void;
  onHome: () => void;
}

export function MeetingLeft({ reason, meetingId, onRejoin, onHome }: MeetingLeftProps): JSX.Element {
  const { tokens } = useTheme();
  const copy = LEAVE_MESSAGES[reason];
  return (
    <View maxWidth="480px" margin="0 auto" padding={tokens.space.xl} data-testid="meeting-left" data-reason={reason}>
      <Flex direction="column" alignItems="center" gap={tokens.space.medium} textAlign="center">
        <Heading level={3}>{copy.title}</Heading>
        <Text color={tokens.colors.font.secondary}>{copy.detail}</Text>
        <Text fontSize={tokens.fontSizes.small} color={tokens.colors.font.tertiary}>
          Meeting PIN: {meetingId}
        </Text>
        <Flex direction="row" gap={tokens.space.small} wrap="wrap" justifyContent="center">
          {reason !== "ended" && (
            <Button variation="primary" onClick={onRejoin}>
              Rejoin
            </Button>
          )}
          <Button onClick={onHome}>Back to home</Button>
        </Flex>
      </Flex>
    </View>
  );
}
