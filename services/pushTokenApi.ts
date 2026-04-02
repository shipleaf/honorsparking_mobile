import { API_URL } from "@/constants/env";

export async function registerPushToken(
  userId: string,
  pushToken: string
): Promise<void> {
  const res = await fetch(`${API_URL}/api/v1/expo/push-token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, pushToken }),
  });
  if (!res.ok) {
    throw new Error(`push token 등록 실패: ${res.status}`);
  }
}

export async function deletePushToken(
  userId: string,
  pushToken: string
): Promise<void> {
  const res = await fetch(`${API_URL}/api/v1/expo/push-token`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, pushToken }),
  });
  if (!res.ok) {
    throw new Error(`push token 삭제 실패: ${res.status}`);
  }
}
