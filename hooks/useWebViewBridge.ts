import { Alert, Linking } from "react-native";
import { RefObject } from "react";
import { WebView } from "react-native-webview";
import { WebViewMessageEvent, ShouldStartLoadRequest } from "react-native-webview/lib/WebViewTypes";
import { ConvertUrl } from "@tosspayments/widget-sdk-react-native/src/utils/convertUrl";
import * as Location from "expo-location";
import { API_URL } from "@/constants/env";
import { registerPushToken, deletePushToken } from "@/services/pushTokenApi";

async function getLocation(): Promise<
  { latitude: number; longitude: number } | undefined
> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") {
    console.warn("위치 권한 거부됨");
    return;
  }
  const location = await Location.getCurrentPositionAsync({});
  const { latitude, longitude } = location.coords;
  return { latitude, longitude };
}

function urlConverter(url: string): void {
  const convertUrl = new ConvertUrl(url);
  if (convertUrl.isAppLink()) {
    convertUrl.launchApp().then((isLaunch) => {
      if (!isLaunch) {
        Alert.alert("앱 실행 실패", "앱을 실행할 수 없습니다.");
      }
    });
  }
}

export function useWebViewBridge(
  webViewRef: RefObject<WebView>,
  expoPushToken: string
): {
  handleWebViewMessage: (event: WebViewMessageEvent) => Promise<void>;
  handleShouldStartLoadWithRequest: (request: ShouldStartLoadRequest) => boolean;
} {
  const handleWebViewMessage = async (event: WebViewMessageEvent) => {
    try {
      const messageData = JSON.parse(event.nativeEvent.data);

      switch (messageData.type) {
        case "GET_LOCATION": {
          const location = await getLocation();
          if (!location) return;

          const jsCode = `
            window.dispatchEvent(new CustomEvent('userLocation', {
              detail: ${JSON.stringify(location)}
            }));
            true;
          `;
          webViewRef.current?.injectJavaScript(jsCode);
          console.log("📡 위치 정보 전송 완료:", location);
          break;
        }

        case "SOCIAL_LOGIN": {
          const { provider } = messageData;
          const loginUrl = `${API_URL}/api/v1/auth/login/oauth/${provider}`;
          Linking.openURL(loginUrl);
          break;
        }

        case "LOGIN_SUCCESS": {
          const { userId } = messageData;
          const pushToken = expoPushToken;
          if (pushToken) {
            await registerPushToken(userId, pushToken);
          }
          break;
        }

        case "LOGOUT": {
          const { userId } = messageData;
          const pushToken = expoPushToken;
          if (pushToken) {
            await deletePushToken(userId, pushToken);
            console.log("로그아웃 시 푸시 토큰 전달 완료:", pushToken);
          } else {
            console.warn("⚠️ 푸시 토큰이 없습니다. 로그아웃 시 전달 실패");
          }
          break;
        }

        default:
          console.warn("⚠️ 알 수 없는 message type:", messageData.type);
      }
    } catch (err) {
      console.error("📛 WebView 메시지 처리 중 오류:", err);
    }
  };

  const handleShouldStartLoadWithRequest = (request: ShouldStartLoadRequest): boolean => {
    const { url } = request;
    if (url.startsWith("http://") || url.startsWith("https://")) {
      return true;
    }
    urlConverter(url);
    return false;
  };

  return { handleWebViewMessage, handleShouldStartLoadWithRequest };
}
