

import { withSupabase } from "@supabase/server";

// Compatibility layer for runtimes without the newer Base64 APIs.
type Base64Options = {
  alphabet?: "base64" | "base64url";
  omitPadding?: boolean;
};

const uint8ArrayConstructor = Uint8Array as typeof Uint8Array & {
  fromBase64?: (
    input: string,
    options?: Base64Options,
  ) => Uint8Array;
};

if (typeof uint8ArrayConstructor.fromBase64 !== "function") {
  Object.defineProperty(Uint8Array, "fromBase64", {
    configurable: true,
    value: (
      input: string,
      
    ): Uint8Array => {
      const normalized = input
        .replace(/-/g, "+")
        .replace(/_/g, "/");

      const padded =
        normalized + "=".repeat((4 - normalized.length % 4) % 4);

      const binary = atob(padded);
      const bytes = new Uint8Array(binary.length);

      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }

      return bytes;
    },
  });
}

const uint8ArrayPrototype = Uint8Array.prototype as Uint8Array & {
  toBase64?: (options?: Base64Options) => string;
};

if (typeof uint8ArrayPrototype.toBase64 !== "function") {
  Object.defineProperty(Uint8Array.prototype, "toBase64", {
    configurable: true,
    value: function (
      this: Uint8Array,
      options?: Base64Options,
    ): string {
      let binary = "";

      for (const byte of this) {
        binary += String.fromCharCode(byte);
      }

      let result = btoa(binary);

      if (options?.alphabet === "base64url") {
        result = result
          .replace(/\+/g, "-")
          .replace(/\//g, "_");
      }

      if (options?.omitPadding) {
        result = result.replace(/=+$/g, "");
      }

      return result;
    },
  });
}

// Import only after installing the compatibility layer.
const { send } = await import("@daaku/webpush");


const FUNCTION_NAME = "Send Class Reminders Function";
const MAX_DELIVERY_ATTEMPTS = 5;

const jsonResponse = (
  data: Record<string, unknown>,
  status = 200,
) => {
  return Response.json(data, { status });
};

function base64UrlToBytes(value: string): Uint8Array {
  const normalized = value
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const padded =
    normalized + "=".repeat((4 - normalized.length % 4) % 4);

  const binary = atob(padded);

  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function createVapidJwk(
  publicKey: string,
  privateKey: string,
): JsonWebKey {
  const publicBytes = base64UrlToBytes(publicKey);
  const privateBytes = base64UrlToBytes(privateKey);

  if (publicBytes.length !== 65 || publicBytes[0] !== 4) {
    throw new Error("VAPID Public Key không hợp lệ.");
  }

  if (privateBytes.length !== 32) {
    throw new Error("VAPID Private Key không hợp lệ.");
  }

  const x = publicBytes.slice(1, 33);
  const y = publicBytes.slice(33, 65);

  return {
    kty: "EC",
    crv: "P-256",
    x: bytesToBase64Url(x),
    y: bytesToBase64Url(y),
    d: bytesToBase64Url(privateBytes),
    ext: true,
    key_ops: ["sign"],
  };
}

function getErrorInfo(error: unknown): {
  message: string;
  statusCode?: number;
  permanent: boolean;
} {
  if (error instanceof Error) {
    const pushError = error as Error & {
      statusCode?: number;
      permanent?: boolean;
      body?: string;
    };

    return {
      message: pushError.message,
      statusCode: pushError.statusCode,
      permanent: pushError.permanent === true,
    };
  }

  return {
    message: String(error),
    permanent: false,
  };
}

function getBackoffMinutes(attempt: number): number {
  return Math.min(2 ** attempt, 60);
}

export default {
  fetch: withSupabase(
    { auth: "secret" },
    async (_req, ctx) => {
      const supabase = ctx.supabaseAdmin;

      try {
        const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
        const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
        const subscriber = Deno.env.get("VAPID_SUBJECT");

        if (!publicKey || !privateKey || !subscriber) {
          throw new Error(
            "Thiếu VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY hoặc VAPID_SUBJECT.",
          );
        }

        const vapid = createVapidJwk(publicKey, privateKey);

        // 1. Claim jobs that are due.
        const { data: jobs, error: claimError } = await supabase.rpc(
          "claim_due_push_notification_jobs",
          {
            p_limit: 20,
            p_lock_seconds: 120,
          },
        );

        if (claimError) {
          throw new Error(`Không thể lấy notification jobs: ${claimError.message}`);
        }

        if (!jobs || jobs.length === 0) {
          return jsonResponse({
            success: true,
            message: "Không có thông báo nào đến hạn.",
            processed: 0,
          });
        }

        let sentJobs = 0;
        let failedJobs = 0;
        let cancelledJobs = 0;
        let sentDevices = 0;
        let failedDevices = 0;

        // 2. Process each claimed job.
        for (const job of jobs) {
          try {
            // Recheck the current session before sending.
            const { data: session, error: sessionError } = await supabase
              .from("teaching_sessions")
              .select(
                "id, user_id, class_name, location, session_date, start_time, reminder_minutes, status",
              )
              .eq("id", job.session_id)
              .eq("user_id", job.user_id)
              .maybeSingle();

            if (sessionError) {
              throw new Error(
                `Không thể kiểm tra lịch dạy: ${sessionError.message}`,
              );
            }

            if (!session || session.status.trim().toLowerCase() !== "scheduled") {
              await supabase
                .from("push_notification_jobs")
                .update({
                  status: "cancelled",
                  locked_until: null,
                  updated_at: new Date().toISOString(),
                  last_error: "Lịch không còn tồn tại hoặc không còn Scheduled.",
                })
                .eq("id", job.job_id);

              cancelledJobs++;
              continue;
            }

            // Recalculate the session time in Vietnam timezone.
            const currentStartAt = new Date(
              `${session.session_date}T${session.start_time}+07:00`,
            );

            const storedStartAt = new Date(job.session_start_at);

            const timeDifference = Math.abs(
              currentStartAt.getTime() - storedStartAt.getTime(),
            );

            const reminderChanged =
              session.reminder_minutes !== job.reminder_minutes;

            if (timeDifference > 1000 || reminderChanged) {
              await supabase
                .from("push_notification_jobs")
                .update({
                  status: "cancelled",
                  locked_until: null,
                  updated_at: new Date().toISOString(),
                  last_error: "Lịch đã thay đổi sau khi job được tạo.",
                })
                .eq("id", job.job_id);

              cancelledJobs++;
              continue;
            }

            // 3. Load active subscriptions for this user.
            const { data: subscriptions, error: subscriptionError } =
              await supabase
                .from("push_subscriptions")
                .select("id, endpoint, p256dh, auth")
                .eq("user_id", job.user_id);

            if (subscriptionError) {
              throw new Error(
                `Không thể lấy subscriptions: ${subscriptionError.message}`,
              );
            }

            if (!subscriptions || subscriptions.length === 0) {
              await supabase
                .from("push_notification_jobs")
                .update({
                  status: "failed",
                  attempts: job.max_attempts,
                  locked_until: null,
                  last_error: "Tài khoản chưa có thiết bị nhận Push Notification.",
                  updated_at: new Date().toISOString(),
                })
                .eq("id", job.job_id);

              failedJobs++;
              continue;
            }

            // 4. Create one delivery record per device.
            const deliveryRows = subscriptions.map((subscription) => ({
              job_id: job.job_id,
              subscription_id: subscription.id,
              user_id: job.user_id,
              status: "pending",
            }));

            const { error: deliveryInsertError } = await supabase
              .from("push_notification_deliveries")
              .upsert(deliveryRows, {
                onConflict: "job_id,subscription_id",
                ignoreDuplicates: true,
              });

            if (deliveryInsertError) {
              throw new Error(
                `Không thể tạo delivery records: ${deliveryInsertError.message}`,
              );
            }

            const { data: deliveries, error: deliveryQueryError } =
              await supabase
                .from("push_notification_deliveries")
                .select(
                  "id, subscription_id, status, attempts",
                )
                .eq("job_id", job.job_id);

            if (deliveryQueryError) {
              throw new Error(
                `Không thể lấy delivery records: ${deliveryQueryError.message}`,
              );
            }

            const subscriptionMap = new Map(
              subscriptions.map((subscription) => [
                subscription.id,
                subscription,
              ]),
            );

            // 5. Send to each device independently.
            for (const delivery of deliveries ?? []) {
              if (
                delivery.status === "sent" ||
                delivery.status === "expired"
              ) {
                continue;
              }

              if (delivery.attempts >= MAX_DELIVERY_ATTEMPTS) {
                continue;
              }

              const subscription = subscriptionMap.get(
                delivery.subscription_id,
              );

              if (!subscription) {
                continue;
              }

              const nextAttempt = delivery.attempts + 1;

              await supabase
                .from("push_notification_deliveries")
                .update({
                  status: "processing",
                  attempts: nextAttempt,
                  last_error: null,
                  updated_at: new Date().toISOString(),
                })
                .eq("id", delivery.id);

              const payload = {
                title: "Nhắc lịch dạy Yoga",
                body: `${session.class_name} bắt đầu lúc ${session.start_time.slice(0, 5)}. Còn ${job.reminder_minutes} phút nữa.`,
                url: "/",
                tag: `yoga-session-${job.session_id}`,
              };

              try {
                await send(
                  {
                    endpoint: subscription.endpoint,
                    keys: {
                      p256dh: subscription.p256dh,
                      auth: subscription.auth,
                    },
                  },
                  JSON.stringify(payload),
                  {
                    vapid: JSON.stringify(vapid),
                    subscriber,
                    ttl: 3600,
                    urgency: "high",
                    topic: `yoga${job.session_id.replace(/-/g, "").slice(0, 24)}`,
                  },
                  {},
                );

                const { error: deliveryUpdateError } = await supabase
                  .from("push_notification_deliveries")
                  .update({
                    status: "sent",
                    sent_at: new Date().toISOString(),
                    last_error: null,
                    updated_at: new Date().toISOString(),
                  })
                  .eq("id", delivery.id);

                if (deliveryUpdateError) {
                  throw new Error(deliveryUpdateError.message);
                }

                sentDevices++;
              } catch (pushError) {
                const info = getErrorInfo(pushError);

                if (info.permanent) {
                  await supabase
                    .from("push_notification_deliveries")
                    .update({
                      status: "expired",
                      last_error: info.message,
                      updated_at: new Date().toISOString(),
                    })
                    .eq("id", delivery.id);

                  await supabase
                    .from("push_subscriptions")
                    .delete()
                    .eq("id", subscription.id)
                    .eq("user_id", job.user_id);

                  continue;
                }

                await supabase
                  .from("push_notification_deliveries")
                  .update({
                    status: "failed",
                    last_error: info.message.slice(0, 1000),
                    updated_at: new Date().toISOString(),
                  })
                  .eq("id", delivery.id);

                failedDevices++;
              }
            }

            // 6. Determine whether the job is complete.
            const { data: finalDeliveries, error: finalQueryError } =
              await supabase
                .from("push_notification_deliveries")
                .select("status, attempts")
                .eq("job_id", job.job_id);

            if (finalQueryError) {
              throw new Error(finalQueryError.message);
            }

            const hasPendingDelivery = (finalDeliveries ?? []).some(
              (delivery) =>
                delivery.status === "pending" ||
                delivery.status === "processing",
            );

            const hasRetryableFailure = (finalDeliveries ?? []).some(
              (delivery) =>
                delivery.status === "failed" &&
                delivery.attempts < MAX_DELIVERY_ATTEMPTS,
            );

            const allCompleted = (finalDeliveries ?? []).every(
              (delivery) =>
                delivery.status === "sent" ||
                delivery.status === "expired" ||
                (
                  delivery.status === "failed" &&
                  delivery.attempts >= MAX_DELIVERY_ATTEMPTS
                ),
            );

            if (allCompleted && !hasRetryableFailure) {
              const hasSuccessfulDelivery = (finalDeliveries ?? []).some(
                (delivery) => delivery.status === "sent",
              );

              await supabase
                .from("push_notification_jobs")
                .update({
                  status: hasSuccessfulDelivery ? "sent" : "failed",
                  sent_at: hasSuccessfulDelivery
                    ? new Date().toISOString()
                    : null,
                  locked_until: null,
                  last_error: hasSuccessfulDelivery
                    ? null
                    : "Không có thiết bị nào nhận được thông báo.",
                  updated_at: new Date().toISOString(),
                })
                .eq("id", job.job_id);

              if (hasSuccessfulDelivery) {
                sentJobs++;
              } else {
                failedJobs++;
              }
            } else if (hasPendingDelivery || hasRetryableFailure) {
              const delayMinutes = getBackoffMinutes(job.attempts);

              await supabase
                .from("push_notification_jobs")
                .update({
                  status: "failed",
                  next_attempt_at: new Date(
                    Date.now() + delayMinutes * 60 * 1000,
                  ).toISOString(),
                  locked_until: null,
                  last_error: "Một số thiết bị chưa nhận được thông báo.",
                  updated_at: new Date().toISOString(),
                })
                .eq("id", job.job_id);

              failedJobs++;
            }
          } catch (jobError) {
            const info = getErrorInfo(jobError);

            const delayMinutes = getBackoffMinutes(job.attempts);

            await supabase
              .from("push_notification_jobs")
              .update({
                status: "failed",
                next_attempt_at: new Date(
                  Date.now() + delayMinutes * 60 * 1000,
                ).toISOString(),
                locked_until: null,
                last_error: info.message.slice(0, 1000),
                updated_at: new Date().toISOString(),
              })
              .eq("id", job.job_id);

            failedJobs++;
          }
        }

        return jsonResponse({
          success: true,
          message: FUNCTION_NAME,
          processed: jobs.length,
          sent_jobs: sentJobs,
          failed_jobs: failedJobs,
          cancelled_jobs: cancelledJobs,
          sent_devices: sentDevices,
          failed_devices: failedDevices,
        });
      } catch (error) {
        console.error(FUNCTION_NAME, error);

        return jsonResponse(
          {
            success: false,
            error: error instanceof Error
              ? error.message
              : "Lỗi không xác định.",
          },
          500,
        );
      }
    },
  ),
};
