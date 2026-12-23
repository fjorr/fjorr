import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { adminKey, isTrusted } from "../_shared/keys.ts"

// Hardcoded map using your exact account IDs from Outstand
const PLATFORM_ID_MAP: Record<string, string> = {
  "instagram": "31abk",
  "x": "afqSb",
  "twitter": "afqSb",
  "youtube": "kGb1h",
  "tiktok": "1OfOG"
}

Deno.serve(async (req) => {
  try {
    if (!isTrusted(req)) {
      return new Response(JSON.stringify({ error: "not allowed" }), {
        status: 401,
        headers: { "Content-Type": "application/json" }
      })
    }

    const { record } = await req.json()
    
    if (!record || !record.caption) {
      return new Response(JSON.stringify({ error: "Missing post caption" }), { 
        status: 400,
        headers: { "Content-Type": "application/json" }
      })
    }

    const outstandApiKey = Deno.env.get("OUTSTAND_API_KEY")
    if (!outstandApiKey) {
      return new Response(JSON.stringify({ error: "Outstand API key missing" }), { 
        status: 500,
        headers: { "Content-Type": "application/json" }
      })
    }

    // Convert human-readable strings ("x", "instagram") to Outstand account IDs
    const targetAccountIds = (record.platforms || []).map((p: string) => {
      const cleanName = p.toLowerCase().trim();
      return PLATFORM_ID_MAP[cleanName] || cleanName; 
    });

    // 1. Prepare standard Outstand Data Schema
    const outstandPayload = {
      containers: [
        {
          content: record.caption,
          ...(record.media_urls && record.media_urls.length > 0 
            ? { 
                media: record.media_urls.map((url: string) => {
                  const filename = url.split('/').pop() || 'upload.png';
                  return { url, filename };
                }) 
              } 
            : {})
        }
      ],
      accounts: targetAccountIds
    }

    // 🛠️ TRACE LOG 1: Track outbound routing data right before network fetch
    console.log("✈️ SENDING PAYLOAD TO OUTSTAND. ACCOUNTS:", JSON.stringify(targetAccountIds));

    // Create a 10-second safety timeout so the Edge Function never hangs infinitely
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    // 2. Fire Request to Outstand
    const response = await fetch("https://api.outstand.so/v1/posts/", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${outstandApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(outstandPayload),
      signal: controller.signal
    })

    clearTimeout(timeoutId);

    // 🛠️ TRACE LOG 2: Capture raw HTTP return status code from the server
    console.log("📥 OUTSTAND RAW HTTP STATUS CODE:", response.status);

    const data = await response.json()

    // 🛠️ TRACE LOG 3: Dump completely parsed body content payload
    console.log("📦 OUTSTAND PARSED RESPONSE DATA:", JSON.stringify(data));

    // 3. Initialize database updater client
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      adminKey()
    )

    // 4. Update the record row status to 'sent' or 'error'
    if (response.ok && data.success !== false) {
      await supabaseClient
        .from("social")
        .update({ status: "sent", outstand_id: data.post?.id || null, error_message: null })
        .eq("id", record.id)
    } else {
      const errorMsg = data.error?.[0]?.message || data.error || "Failed to post to Outstand";
      
      // 🔴 REJECTION LOG: Pipes background API failure data straight to your telemetry stream
      console.error("❌ OUTSTAND REJECTION LOG:", JSON.stringify(data, null, 2));

      await supabaseClient
        .from("social")
        .update({ status: "error", error_message: errorMsg })
        .eq("id", record.id)
    }

    return new Response(JSON.stringify({ success: response.ok, outstand_response: data }), {
      status: response.status,
      headers: { "Content-Type": "application/json" },
    })

  } catch (error) {
    // Catch-all runtime execution log
    console.error("💀 EDGE FUNCTION CRITICAL ERROR:", error.message);
    
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    })
  }
})