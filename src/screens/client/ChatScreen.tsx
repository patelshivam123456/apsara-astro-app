import { Redirect } from "expo-router";

export function ChatScreen() {
  return <Redirect href={{ pathname: "/astrologers", params: { mode: "chat" } }} />;
}
