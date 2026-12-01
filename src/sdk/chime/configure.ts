import { Amplify } from "aws-amplify";
import config from "../../../amplify_outputs.json";

let configured = false;

export function configure(): void {
  if (configured) return;
  configured = true;
  Amplify.configure(config);
}
