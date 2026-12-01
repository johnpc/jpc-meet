import { Heading, Image, Text } from "@aws-amplify/ui-react";

export const Header = ({ compact = false }: { compact?: boolean }): JSX.Element => {
  const goHome = (): void => {
    window.location.href = "/";
  };

  return (
    <header className={`app-header ${compact ? "app-header--compact" : ""}`}>
      <button type="button" className="app-brand" onClick={goHome} aria-label="meet.jpc.io home">
        <Image objectFit="initial" src="/maskable.png" alt="" className="app-logo" />
        <span className="app-brand-text">
          <Heading level={5} className="app-title">
            meet.jpc.io
          </Heading>
          {!compact && (
            <Text as="span" fontSize="small">
              Zero-auth video conferencing
            </Text>
          )}
        </span>
      </button>
    </header>
  );
};
