import React, { useEffect, useRef, useState } from "react";
import {
  SafeAreaView,
  Alert,
  BackHandler,
  ActivityIndicator,
  StyleSheet,
  View,
  Image,
  Platform,
  Linking,
  Animated,
  Text,
} from "react-native";
import { WebView } from "react-native-webview";
import { ConvertUrl } from "@tosspayments/widget-sdk-react-native/src/utils/convertUrl";
// 👇 가장 위에 추가 (컴포넌트 외부)
import * as SplashScreen from "expo-splash-screen";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";

interface NavState {
  url: string;
  canGoBack: boolean;
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const getLocation = async () => {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") {
    console.warn("위치 권한 거부됨");
    return;
  }

  const location = await Location.getCurrentPositionAsync({});
  const { latitude, longitude } = location.coords;

  return { latitude, longitude };
};

export default function WebViewScreen() {
  const webViewRef = useRef<WebView>(null);
  const webviewRef = useRef<WebView>(null);
  const [navState, setNavState] = useState<NavState>({
    url: "",
    canGoBack: false,
  });
  const [isWebViewReady, setIsWebViewReady] = useState(false);
  const [expoPushToken, setExpoPushToken] = useState("");
  const [channels, setChannels] = useState<Notifications.NotificationChannel[]>(
    []
  );
  const [notification, setNotification] = useState<
    Notifications.Notification | undefined
  >(undefined);
  const notificationListener = useRef<Notifications.EventSubscription>();
  const responseListener = useRef<Notifications.EventSubscription>();
  const backPressRef = useRef<number>(0);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [showExitToast, setShowExitToast] = useState(false);

  const showToast = () => {
    setShowExitToast(true);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setTimeout(() => {
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }).start(() => setShowExitToast(false));
      }, 1500);
    });
  };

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
        }, 500); // 500ms 정도로 먼저 시도해보고, 필요시 늘려도 OK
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

  // useEffect(() => {
  //   const clearScheduledNotifications = async () => {
  //     await Notifications.cancelAllScheduledNotificationsAsync();
  //     console.log("⛔ 모든 예약된 알림 제거 완료");
  //   };

  //   clearScheduledNotifications();
  // }, []);

  useEffect(() => {
    registerForPushNotificationsAsync().then(
      (token) => token && setExpoPushToken(token)
    );

    if (Platform.OS === "android") {
      Notifications.getNotificationChannelsAsync().then((value) =>
        setChannels(value ?? [])
      );
    }
    notificationListener.current =
      Notifications.addNotificationReceivedListener((notification) => {
        setNotification(notification);
      });

    Notifications.addNotificationResponseReceivedListener((response) => {
      const payload = response.notification.request.content.data;

      // 예시: 특정 페이지로 이동
      const url = payload?.url;
      if (url) {
        webViewRef.current?.injectJavaScript(`
          window.location.href = "${url}";
        `);
      }
    });

    return () => {
      notificationListener.current &&
        Notifications.removeNotificationSubscription(
          notificationListener.current
        );
      responseListener.current &&
        Notifications.removeNotificationSubscription(responseListener.current);
    };
  }, []);

  useEffect(() => {
    const sendLocationToWeb = async () => {
      const location = await getLocation();
      if (!location) return;

      const jsCode = `
        window.dispatchEvent(new CustomEvent('userLocation', {
          detail: ${JSON.stringify(location)}
        }));
        true;
      `;
      webviewRef.current?.injectJavaScript(jsCode);
    };

    sendLocationToWeb();
  }, []);

  // 뒤로 가기 버튼 핸들링
  useEffect(() => {
    const handleBackPress = () => {
      const isRootPage =
        navState.url === "https://honorsparking-web.vercel.app/" ||
        navState.url === "https://honorsparking-web.vercel.app/login";

      if (navState.canGoBack && !isRootPage) {
        webViewRef.current?.goBack();
      } else {
        const now = Date.now();
        if (backPressRef.current && now - backPressRef.current < 1500) {
          BackHandler.exitApp();
        } else {
          backPressRef.current = now;
          if (Platform.OS === "android") {
            showToast();
          }
        }
      }
      return true;
    };

    BackHandler.addEventListener("hardwareBackPress", handleBackPress);
    return () => {
      BackHandler.removeEventListener("hardwareBackPress", handleBackPress);
    };
  }, [navState]);

  // WebView 로드 완료되면 스플래시 숨김
  const handleWebViewLoadEnd = async () => {
    setIsWebViewReady(true);
  };

  const handleWebViewMessage = async (event: any) => {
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
          /// 소셜 로그인
          const { provider } = messageData;
          const loginUrl = `https://honorsparking.duckdns.org/api/v1/auth/login/oauth/${provider}`;
          Linking.openURL(loginUrl);
          break;
        }

        case "LOGIN_SUCCESS": {
          const userId = messageData.userId;
          const pushToken = await registerForPushNotificationsAsync();

          // console.log(userId, pushToken)
          // console.log(pushToken);

          if (pushToken) {
            await fetch(
              "https://honorsparking.duckdns.org/api/v1/expo/push-token",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  userId,
                  pushToken,
                }),
              }
            );
          }
          break;
        }
        case "LOGOUT": {
          const userId = messageData.userId;
          const pushToken = expoPushToken; // 이미 state에 저장돼 있음

          if (pushToken) {
            await fetch(
              "https://honorsparking.duckdns.org/api/v1/expo/push-token",
              {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  userId,
                  pushToken,
                }),
              }
            );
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

  const handleShouldStartLoadWithRequest = (navState: any) => {
    const { url } = navState;
    if (url.startsWith("http://") || url.startsWith("https://")) {
      return true;
    } else {
      urlConverter(url);
      return false;
    }
  };

  const urlConverter = (url: string) => {
    const convertUrl = new ConvertUrl(url);
    if (convertUrl.isAppLink()) {
      convertUrl.launchApp().then((isLaunch) => {
        if (!isLaunch) {
          Alert.alert("앱 실행 실패", "앱을 실행할 수 없습니다.");
        }
      });
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      {!isWebViewReady && (
        <View style={styles.splashContainer}>
          <Image
            source={require("../../assets/images/splash-image.png")}
            style={styles.splashImage}
            resizeMode="contain"
          />
        </View>
      )}
      <WebView
        source={{ uri: "https://honorsparking-web.vercel.app/" }}
        userAgent="Honors-WebView"
        ref={webViewRef}
        onLoadEnd={handleWebViewLoadEnd}
        onShouldStartLoadWithRequest={handleShouldStartLoadWithRequest}
        originWhitelist={["*"]}
        onNavigationStateChange={(nav) =>
          setNavState({ url: nav.url, canGoBack: nav.canGoBack })
        }
        onMessage={handleWebViewMessage} // 👈 여기 추가
        style={{ flex: 1, opacity: isWebViewReady ? 1 : 0 }}
      />
      {showExitToast && (
        <Animated.View style={[styles.toast, { opacity: fadeAnim }]}>
          <Text style={styles.toastText}>
            한번 더 클릭하면 앱이 종료됩니다.
          </Text>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 10,
    backgroundColor: "#fff",
  },
  splashImage: {
    width: "100%",
    height: "100%",
  },
  toast: {
    position: "absolute",
    bottom: 50,
    alignSelf: "center",
    backgroundColor: "rgba(0, 0, 0, 0.75)",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  toastText: {
    color: "#fff",
    fontSize: 14,
  },
});

async function registerForPushNotificationsAsync() {
  let token;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("myNotificationChannel", {
      name: "A channel is needed for the permissions prompt to appear",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#FF231F7C",
    });
  }

  if (Device.isDevice) {
    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== "granted") {
      alert("Failed to get push token for push notification!");
      return;
    }
    try {
      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ?? // eas project Id 추출(app.json)
        Constants?.easConfig?.projectId;
      if (!projectId) {
        throw new Error("Project ID not found");
      }
      token = (
        await Notifications.getExpoPushTokenAsync({
          projectId,
        })
      ).data;
      console.log(token);
    } catch (e) {
      token = `${e}`;
    }
  } else {
    alert("Must use physical device for Push Notifications");
  }

  return token;
}
