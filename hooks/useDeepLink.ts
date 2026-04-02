import { useEffect } from "react";
import { Linking } from "react-native";
import { RefObject } from "react";
import { WebView } from "react-native-webview";

export function useDeepLink(webViewRef: RefObject<WebView>): void {
  useEffect(() => {
    const handleDeepLink = (event: { url: string }) => {
      const parsed = new URL(event.url);
      const sessionId = parsed.searchParams.get("sessionId");

      if (sessionId) {
        setTimeout(() => {
          const jsCode = `
            window.dispatchEvent(new CustomEvent('sessionReceived', {
              detail: { sessionId: "${sessionId}" }
            }));
            true;
          `;
          webViewRef.current?.injectJavaScript(jsCode);
          console.log("✅ sessionId 전달 완료:", sessionId);
        }, 500);
      }
    };

    const subscription = Linking.addEventListener("url", handleDeepLink);

    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink({ url });
    });

    return () => {
      subscription.remove();
    };
  }, []);
}
