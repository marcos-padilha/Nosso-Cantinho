import { createClient } from "npm:@supabase/supabase-js@2";
import { ApiClient, BibleClient } from "npm:@youversion/platform-core";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-couple-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const secretKeys = JSON.parse(
  Deno.env.get("SUPABASE_SECRET_KEYS")!
);

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  secretKeys.default
);

function base64url(data: Uint8Array): string {
  let binary = "";
  data.forEach(byte => binary += String.fromCharCode(byte));

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function decodeBase64url(value: string): Uint8Array {
  const base64 = value
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const binary = atob(base64);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function createToken(theme: "azul" | "rosa"): Promise<string> {
  const secret = Deno.env.get("SESSION_SECRET");

  if (!secret) throw new Error("SESSION_SECRET não configurado");

  const payload = {
    authorized: true,
    theme,
    expiresAt: Date.now() + 12 * 60 * 60 * 1000,
  };

  const encodedPayload = base64url(
    new TextEncoder().encode(JSON.stringify(payload))
  );

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(encodedPayload)
  );

  return `${encodedPayload}.${base64url(new Uint8Array(signature))}`;
}

async function verifyToken(
  token: string
): Promise<"azul" | "rosa" | null> {
  try {
    const partes = token.split(".");

    if (partes.length !== 2) return null;

    const [payload, signature] = partes;

    if (!payload || !signature) return null;

    const secret = Deno.env.get("SESSION_SECRET");
    if (!secret) return null;

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      decodeBase64url(signature),
      new TextEncoder().encode(payload)
    );

    if (!valid) return null;

    const data = JSON.parse(
      new TextDecoder().decode(decodeBase64url(payload))
    );

    if (
      data.authorized !== true ||
      data.expiresAt <= Date.now() ||
      !["azul", "rosa"].includes(data.theme)
    ) {
      return null;
    }

    return data.theme;
  } catch {
    return null;
  }
}

function response(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: corsHeaders,
  });
}


const PODCAST_RSS_URL =
  "https://anchor.fm/s/3410005c/podcast/rss";

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) =>
      String.fromCodePoint(Number(code))
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, code) =>
      String.fromCodePoint(parseInt(code, 16))
    )
    .trim();
}

function extractXmlTag(
  xml: string,
  tag: string
): string | null {
  const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const regex = new RegExp(
    `<${escapedTag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escapedTag}>`,
    "i"
  );

  const match = xml.match(regex);

  return match ? decodeXml(match[1]) : null;
}

function extractXmlAttribute(
  xml: string,
  tag: string,
  attribute: string
): string | null {
  const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const escapedAttribute = attribute.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const regex = new RegExp(
    `<${escapedTag}\\b[^>]*\\b${escapedAttribute}=["']([^"']+)["']`,
    "i"
  );

  const match = xml.match(regex);

  return match ? decodeXml(match[1]) : null;
}

function cleanPodcastDescription(value: string | null): string {
  if (!value) return "";

  return decodeXml(value)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return response({ error: "Método não permitido" }, 405);
  }

  try {
    const body = await req.json();
    const { action } = body;

    // LOGIN
if (action === "login") {
  const password = body.password;

  const bluePassword = Deno.env.get("COUPLE_PASSWORD_BLUE");
  const pinkPassword = Deno.env.get("COUPLE_PASSWORD_PINK");

if (
  typeof password !== "string"
) {
  return response({ error: "Senha inválida" }, 400);
}

if (!bluePassword || !pinkPassword) {
  console.error("Senhas não configuradas no servidor");

  return response({
    error: "Configuração de autenticação incompleta"
  }, 500);
}

if (bluePassword === pinkPassword) {
  console.error("As duas senhas precisam ser diferentes");

  return response({
    error: "Configuração de autenticação inválida"
  }, 500);
}

console.log("Diagnóstico do login:", {
  blueConfigured: Boolean(bluePassword),
  pinkConfigured: Boolean(pinkPassword),
  legacyConfigured: Boolean(Deno.env.get("COUPLE_PASSWORD")),
  passwordsAreDifferent: bluePassword !== pinkPassword
});

  let theme: "azul" | "rosa" | null = null;

  if (password === bluePassword) {
    theme = "azul";
  } else if (password === pinkPassword) {
    theme = "rosa";
  }

  if (!theme) {
    return response({ error: "Senha incorreta" }, 401);
  }

  const token = await createToken(theme);

  return response({
    success: true,
    token,
    theme,
  });
}

    // VERIFICAÇÃO DA SESSÃO
const token = req.headers.get("x-couple-token");

if (!token) {
  return response({ error: "Acesso não autorizado" }, 401);
}

const theme = await verifyToken(token);

if (!theme) {
  return response({ error: "Acesso não autorizado" }, 401);
}

if (action === "session") {
  return response({
    success: true,
    theme,
  });
}


// ==========================================
// BÍBLIA — LISTAR VERSÕES DISPONÍVEIS
// ==========================================

// ==========================================
// BÍBLIA — TESTE DE ACESSO À NVI
// ==========================================

if (action === "test-nvi-passage") {
  const appKey = Deno.env.get("YOUVERSION_APP_KEY");

  if (!appKey) {
    return response({
      error: "A integração com a YouVersion não está configurada."
    }, 500);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const url = new URL(
      "https://api.youversion.com/v1/bibles/129/passages/JHN.3.16"
    );

    url.searchParams.set("format", "text");

    const bibleResponse = await fetch(url, {
      method: "GET",
      headers: {
        "X-YVP-App-Key": appKey,
        "Accept": "application/json"
      },
      signal: controller.signal
    });

    if (!bibleResponse.ok) {
      console.error(
        "Erro no teste de acesso à NVI:",
        bibleResponse.status
      );

      return response({
        error: "Não foi possível acessar o texto da NVI.",
        status: bibleResponse.status
      }, 502);
    }

    const result = await bibleResponse.json();

    return response({
      success: true,
      passage: result
    });

  } catch (error) {
    console.error("Erro no teste da NVI:", error);

    return response({
      error: "Falha ao consultar o texto da NVI."
    }, 502);

  } finally {
    clearTimeout(timeout);
  }
}

if (action === "list-bible-versions") {
  const appKey = Deno.env.get("YOUVERSION_APP_KEY");

  if (!appKey) {
    console.error("YOUVERSION_APP_KEY não configurada");

    return response({
      error: "A integração com a YouVersion não está configurada."
    }, 500);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const url = new URL("https://api.youversion.com/v1/bibles");
    url.searchParams.append("language_ranges[]", "pt");

    const bibleResponse = await fetch(url, {
      method: "GET",
      headers: {
        "X-YVP-App-Key": appKey,
        "Accept": "application/json"
      },
      signal: controller.signal
    });

    if (!bibleResponse.ok) {
      console.error(
        "Erro ao consultar versões da YouVersion:",
        bibleResponse.status
      );

      if (bibleResponse.status === 401) {
        return response({
          error: "A YouVersion não reconheceu a App Key."
        }, 502);
      }

      if (bibleResponse.status === 403) {
        return response({
          error: "A YouVersion não autorizou o acesso solicitado. Verifique as licenças do aplicativo."
        }, 502);
      }

      return response({
        error: "Não foi possível consultar as versões bíblicas."
      }, 502);
    }

    const result = await bibleResponse.json();

    const versions = (result.data || []).map((bible: any) => ({
      id: bible.id,
      abbreviation: bible.abbreviation,
      localized_abbreviation: bible.localized_abbreviation,
      title: bible.title,
      localized_title: bible.localized_title,
      language_tag: bible.language_tag,
      publisher_name: bible.publisher_name,
      copyright: bible.copyright
    }));

    return response({
      success: true,
      versions
    });

  } catch (error) {
    console.error("Erro na consulta de versões bíblicas:", error);

    return response({
      error: "Não foi possível consultar as versões bíblicas."
    }, 502);

  } finally {
    clearTimeout(timeout);
  }
}


// ==========================================
// BÍBLIA — CARREGAR ÍNDICE DA NVI
// ==========================================

if (action === "get-bible-index") {
  const appKey = Deno.env.get("YOUVERSION_APP_KEY");

  if (!appKey) {
    console.error("YOUVERSION_APP_KEY não configurada");

    return response({
      error: "A integração com a YouVersion não está configurada."
    }, 500);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const bibleResponse = await fetch(
      "https://api.youversion.com/v1/bibles/129/index",
      {
        method: "GET",
        headers: {
          "X-YVP-App-Key": appKey,
          "Accept": "application/json"
        },
        signal: controller.signal
      }
    );

    if (!bibleResponse.ok) {
      console.error(
        "Erro ao consultar índice da NVI:",
        bibleResponse.status
      );

      return response({
        error: "Não foi possível carregar o índice da NVI.",
        status: bibleResponse.status
      }, 502);
    }

    const index = await bibleResponse.json();

    return response({
      success: true,
      bibleId: 129,
      index
    });

  } catch (error) {
    console.error("Erro ao carregar índice da NVI:", error);

    return response({
      error: "Falha ao consultar o índice da Bíblia."
    }, 502);

  } finally {
    clearTimeout(timeout);
  }
}


 // ==========================================
 // BÍBLIA — CARREGAR TEXTO DE UM CAPÍTULO
 // ==========================================

if (action === "get-bible-passage") {
  const appKey = Deno.env.get("YOUVERSION_APP_KEY");
  const passageId = body.passageId;

  if (!appKey) {
    return response({
      error: "A integração com a YouVersion não está configurada."
    }, 500);
  }

  if (
    typeof passageId !== "string" ||
    !/^[A-Z0-9]{3}\.\d+$/.test(passageId)
  ) {
    return response({
      error: "Referência bíblica inválida."
    }, 400);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const apiClient = new ApiClient({ appKey });
    const bibleClient = new BibleClient(apiClient);

    const passage = await bibleClient.getPassage(
      129,
      passageId,
      "html",
      true,
      true,
      false
    );
        const versionResponse = await fetch(
      "https://api.youversion.com/v1/bibles/129",
      {
        method: "GET",
        headers: {
          "X-YVP-App-Key": appKey,
          "Accept": "application/json"
        },
        signal: controller.signal
      }
    );

    if (!versionResponse.ok) {
      throw new Error("Não foi possível consultar os dados da versão NVI.");
    }

    const version = await versionResponse.json();

    const attribution =
      typeof version.copyright === "string"
        ? version.copyright.trim()
        : typeof version.promotional_content === "string"
          ? version.promotional_content.trim()
          : "";

    if (!attribution) {
      throw new Error("A atribuição da versão NVI não foi encontrada.");
    }
      return response({
        success: true,
        passage: {
          id: passageId,
          reference: passage.reference || passageId,
          content: passage.content
        },
        attribution
      });
      
  } catch (error) {
    console.error("YOUVERSION_PASSAGE_EXCEPTION:", error);

    return response({
      error: "Falha ao consultar ou transformar o capítulo bíblico."
    }, 502);

  } finally {
    clearTimeout(timeout);
  }
}


// ==========================================
// BÍBLIA — REFERÊNCIAS CRUZADAS
// ==========================================

if (action === "get-bible-cross-references") {
  const book = body.book;
  const chapter = Number(body.chapter);
  const verse = Number(body.verse);

  if (
    typeof book !== "string" ||
    !/^[A-Z0-9]{3}$/.test(book) ||
    !Number.isInteger(chapter) ||
    chapter < 1 ||
    !Number.isInteger(verse) ||
    verse < 1
  ) {
    return response({
      error: "Referência bíblica inválida."
    }, 400);
  }

  const { data, error } = await supabase
    .from("bible_cross_references")
    .select(`
      id,
      source_book_code,
      source_chapter,
      source_verse,
      anchor_text,
      anchor_language,
      anchor_translation,
      anchor_sort,
      reference_list,
      source_name,
      source_url,
      source_license
    `)
    .eq("source_book_code", book)
    .eq("source_chapter", chapter)
    .eq("source_verse", verse)
    .order("anchor_sort", { ascending: true });

  if (error) {
    console.error("Erro ao consultar referências cruzadas:", error);

    return response({
      error: "Não foi possível carregar as referências cruzadas."
    }, 500);
  }

  return response({
    success: true,
    references: data || []
  });
}



// ==========================================
// REFERÊNCIAS CRUZADAS — PESSOAIS
// Compartilhadas entre os dois perfis do casal
// ==========================================

function personalReferenceValidPassage(book: unknown, chapter: unknown, verse: unknown) {
  return typeof book === "string" &&
    /^[A-Z0-9]{3}$/.test(book) &&
    Number.isInteger(Number(chapter)) && Number(chapter) > 0 &&
    Number.isInteger(Number(verse)) && Number(verse) > 0;
}

function personalReferenceValidData(data: Record<string, unknown>) {
  if (
    !personalReferenceValidPassage(data.source_book_id, data.source_chapter, data.source_verse) ||
    !personalReferenceValidPassage(data.related_book_id, data.related_chapter, data.related_verse)
  ) return false;

  if (
    typeof data.relationship_type !== "string" ||
    !data.relationship_type.trim() ||
    data.relationship_type.length > 100
  ) return false;

  if (data.title !== undefined && data.title !== null &&
      (typeof data.title !== "string" || data.title.length > 150)) return false;

  if (data.explanation !== undefined &&
      (typeof data.explanation !== "string" || data.explanation.length > 10000)) return false;

  if (data.personal_notes !== undefined && data.personal_notes !== null &&
      (typeof data.personal_notes !== "string" || data.personal_notes.length > 10000)) return false;

  if (data.tags !== undefined &&
      (!Array.isArray(data.tags) || data.tags.length > 20 ||
       !data.tags.every((tag: unknown) => typeof tag === "string" && tag.length <= 40))) return false;

  return true;
}

function personalReferencePrepareData(data: Record<string, unknown>) {
  return {
    source_book_id: data.source_book_id,
    source_chapter: Number(data.source_chapter),
    source_verse: Number(data.source_verse),
    related_book_id: data.related_book_id,
    related_chapter: Number(data.related_chapter),
    related_verse: Number(data.related_verse),
    title: typeof data.title === "string" ? data.title.trim() || null : null,
    relationship_type: (data.relationship_type as string).trim(),
    explanation: typeof data.explanation === "string" ? data.explanation.trim() : "",
    personal_notes: typeof data.personal_notes === "string" ? data.personal_notes.trim() || null : null,
    tags: Array.isArray(data.tags)
      ? data.tags.map((tag: string) => tag.trim()).filter(Boolean)
      : []
  };
}

if (action === "list-personal-cross-references") {
  const { data, error } = await supabase
    .from("personal_cross_references")
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return response({ success: true, references: data || [] });
}

if (action === "create-personal-cross-reference") {
  const input = body.reference as Record<string, unknown> | undefined;
  if (!input || typeof input !== "object" || !personalReferenceValidData(input)) {
    return response({ error: "Dados da referência inválidos." }, 400);
  }

  const { data, error } = await supabase
    .from("personal_cross_references")
    .insert({
      ...personalReferencePrepareData(input),
      created_by_theme: theme
    })
    .select()
    .single();

  if (error) throw error;
  return response({ success: true, reference: data });
}

if (action === "update-personal-cross-reference") {
  const id = body.id;
  const input = body.reference as Record<string, unknown> | undefined;

  if (
    typeof id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ||
    !input || typeof input !== "object" || !personalReferenceValidData(input)
  ) {
    return response({ error: "Dados da referência inválidos." }, 400);
  }

  const { data, error } = await supabase
    .from("personal_cross_references")
    .update({
      ...personalReferencePrepareData(input),
      updated_at: new Date().toISOString()
    })
    .eq("id", id)
    .select()
    .maybeSingle();

  if (error) throw error;
  if (!data) return response({ error: "Referência não encontrada." }, 404);
  return response({ success: true, reference: data });
}

if (action === "delete-personal-cross-reference") {
  const id = body.id;
  if (
    typeof id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    return response({ error: "Identificador inválido." }, 400);
  }

  const { data, error } = await supabase
    .from("personal_cross_references")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) return response({ error: "Referência não encontrada." }, 404);
  return response({ success: true });
}


// ==========================================
// PODCASTS — EPISÓDIO MAIS RECENTE
// ==========================================


if (action === "get-latest-podcast-episode") {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const rssResponse = await fetch(PODCAST_RSS_URL, {
      signal: controller.signal,
      headers: {
        "User-Agent": "NossoCantinho/1.0",
        "Accept": "application/rss+xml, application/xml, text/xml"
      }
    });

    if (!rssResponse.ok) {
      console.error("Falha ao consultar RSS:", rssResponse.status);

      return response({
        error: "Não foi possível consultar os episódios agora."
      }, 502);
    }

    const rss = await rssResponse.text();

    const itemMatches = [
      ...rss.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)
    ];

    if (itemMatches.length === 0) {
      return response({
        error: "Nenhum episódio encontrado no feed."
      }, 404);
    }

    const episodes = itemMatches.slice(0, 30).map((match) => {
      const item = match[1];

      const title = extractXmlTag(item, "title");
      const description = extractXmlTag(item, "description");
      const pubDate = extractXmlTag(item, "pubDate");

      const audioUrl = extractXmlAttribute(
        item,
        "enclosure",
        "url"
      );

      const episodeLink = extractXmlTag(item, "link");

      const episodeImage =
        extractXmlAttribute(item, "itunes:image", "href") ||
        extractXmlAttribute(item, "media:thumbnail", "url");

      if (!title || !audioUrl) return null;

      try {
        const parsedAudioUrl = new URL(audioUrl);

        if (parsedAudioUrl.protocol !== "https:") return null;

        return {
          title,
          description: cleanPodcastDescription(description),
          pub_date: pubDate,
          audio_url: parsedAudioUrl.href,
          episode_url: episodeLink,
          image_url: episodeImage
        };
      } catch {
        return null;
      }
    }).filter((episode) => episode !== null);

    if (episodes.length === 0) {
      return response({
        error: "Não foi possível encontrar episódios válidos."
      }, 502);
    }

    const latestEpisode = episodes[0];

    return response({
      success: true,
      episode: latestEpisode,
      episodes
    });

  } catch (error) {
    console.error("Erro ao consultar episódio:", error);

    return response({
      error: "Não foi possível carregar o episódio mais recente."
    }, 502);

  } finally {
    clearTimeout(timeout);
  }
}



// ==========================================
// NOTEBOOKS — IMAGENS
// ==========================================

const NOTEBOOK_BUCKET = "Notebook's";
const MAX_NOTEBOOK_IMAGE_SIZE = 4 * 1024 * 1024;

if (action === "upload-notebook-image") {
  const owner = body.notebook_owner;
  const subtopicId = body.subtopic_id;
  const imageBase64 = body.image;
  const imageType = body.image_type;

  if (
    !["ana", "marcos"].includes(owner) ||
    typeof subtopicId !== "string" ||
    typeof imageBase64 !== "string" ||
    !imageBase64 ||
    typeof imageType !== "string"
  ) {
    return response({ error: "Dados da imagem inválidos" }, 400);
  }

  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
  };

  const extension = extensions[imageType];

  if (!extension) {
    return response({ error: "Formato de imagem não permitido" }, 400);
  }

  if (imageBase64.length > 6_000_000) {
    return response({ error: "Imagem muito grande. Limite: 4 MB." }, 413);
  }

  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(imageBase64)) {
    return response({ error: "Arquivo de imagem inválido" }, 400);
  }

  let imageData: Uint8Array;

  try {
    imageData = Uint8Array.from(
      atob(imageBase64),
      char => char.charCodeAt(0)
    );
  } catch {
    return response({ error: "Não foi possível ler a imagem" }, 400);
  }

  if (
    imageData.length === 0 ||
    imageData.length > MAX_NOTEBOOK_IMAGE_SIZE
  ) {
    return response({ error: "Imagem vazia ou maior que 4 MB" }, 413);
  }

  // Confirma que o subtema pertence ao caderno informado.
  const { data: subtopic, error: subtopicError } = await supabase
    .from("notebook_subtopics")
    .select("id")
    .eq("id", subtopicId)
    .eq("notebook_owner", owner)
    .maybeSingle();

  if (subtopicError) throw subtopicError;

  if (!subtopic) {
    return response({ error: "Caderno não encontrado" }, 404);
  }

  const imagePath =
    `${owner}/${subtopicId}/${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } = await supabase
    .storage
    .from(NOTEBOOK_BUCKET)
    .upload(imagePath, imageData, {
      contentType: imageType,
      upsert: false
    });

  if (uploadError) throw uploadError;

  const { data: signedImage, error: signedError } = await supabase
    .storage
    .from(NOTEBOOK_BUCKET)
    .createSignedUrl(imagePath, 60 * 60);

  if (signedError) {
    await supabase.storage
      .from(NOTEBOOK_BUCKET)
      .remove([imagePath]);

    throw signedError;
  }

  return response({
    success: true,
    path: imagePath,
    image_url: signedImage.signedUrl
  });
}

if (action === "get-notebook-image-urls") {
  const owner = body.notebook_owner;
  const subtopicId = body.subtopic_id;
  const paths = body.paths;

  if (
    !["ana", "marcos"].includes(owner) ||
    typeof subtopicId !== "string" ||
    !Array.isArray(paths) ||
    paths.length > 50 ||
    !paths.every(path => typeof path === "string")
  ) {
    return response({ error: "Dados inválidos" }, 400);
  }

  const { data: subtopic, error: subtopicError } = await supabase
    .from("notebook_subtopics")
    .select("id")
    .eq("id", subtopicId)
    .eq("notebook_owner", owner)
    .maybeSingle();

  if (subtopicError) throw subtopicError;

  if (!subtopic) {
    return response({ error: "Caderno não encontrado" }, 404);
  }

  const prefix = `${owner}/${subtopicId}/`;

  const validPathPattern =
    new RegExp(
      `^${owner}/${subtopicId}/[0-9a-f-]{36}\\.(jpg|png|webp)$`,
      "i"
    );

  if (!paths.every(path =>
    path.startsWith(prefix) &&
    validPathPattern.test(path)
  )) {
    return response({ error: "Caminho de imagem inválido" }, 400);
  }

  const uniquePaths = [...new Set(paths)];

  const images = await Promise.all(
    uniquePaths.map(async path => {
      const { data, error } = await supabase
        .storage
        .from(NOTEBOOK_BUCKET)
        .createSignedUrl(path, 60 * 60);

      if (error) throw error;

      return {
        path,
        image_url: data.signedUrl
      };
    })
  );

  return response({ success: true, images });
}

// ==========================================
// NOTEBOOKS — TEMAS
// ==========================================

if (action === "list-topics") {
  const owner = body.notebook_owner;

  if (!["ana", "marcos"].includes(owner)) {
    return response({ error: "Notebook inválido" }, 400);
  }

  const { data, error } = await supabase
    .from("notebook_topics")
    .select("*")
    .eq("notebook_owner", owner)
    .order("position")
    .order("created_at");

  if (error) throw error;

  return response({ topics: data });
}

if (action === "create-topic") {
  const owner = body.notebook_owner;
  const name = body.name?.trim();

  if (!["ana", "marcos"].includes(owner) || !name) {
    return response({ error: "Dados inválidos" }, 400);
  }

  const { data, error } = await supabase
    .from("notebook_topics")
    .insert({
      notebook_owner: owner,
      name
    })
    .select()
    .single();

  if (error) throw error;

  return response({ success: true, topic: data });
}

if (action === "rename-topic") {
  const owner = body.notebook_owner;
  const id = body.id;
  const name = body.name?.trim();

  if (!["ana", "marcos"].includes(owner) ||
      typeof id !== "string" ||
      !name) {
    return response({ error: "Dados inválidos" }, 400);
  }

  const { data, error } = await supabase
    .from("notebook_topics")
    .update({ name })
    .eq("id", id)
    .eq("notebook_owner", owner)
    .select()
    .maybeSingle();

  if (error) throw error;
  if (!data) return response({ error: "Tema não encontrado" }, 404);

  return response({ success: true, topic: data });
}

if (action === "delete-topic") {
  const owner = body.notebook_owner;
  const id = body.id;

  if (!["ana", "marcos"].includes(owner) ||
      typeof id !== "string") {
    return response({ error: "Dados inválidos" }, 400);
  }

  const { data: topic, error: topicError } = await supabase
    .from("notebook_topics")
    .select("id")
    .eq("id", id)
    .eq("notebook_owner", owner)
    .maybeSingle();

  if (topicError) throw topicError;
  if (!topic) return response({ error: "Tema não encontrado" }, 404);

  const { count, error: dependencyError } = await supabase
    .from("notebook_subtopics")
    .select("id", { count: "exact", head: true })
    .eq("topic_id", id)
    .eq("notebook_owner", owner);

  if (dependencyError) throw dependencyError;
  if (count > 0) {
    return response({
      error: "Este tema possui cadernos vinculados. Remova ou mova os cadernos antes de excluir o tema.",
      dependency_count: count,
      dependency_type: "subtopics"
    }, 409);
  }

  const { data, error } = await supabase
    .from("notebook_topics")
    .delete()
    .eq("id", id)
    .eq("notebook_owner", owner)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) return response({ error: "Tema não encontrado" }, 404);

  return response({ success: true });
}


// ==========================================
// NOTEBOOKS — SUBTEMAS
// ==========================================

if (action === "list-subtopics") {
  const owner = body.notebook_owner;
  const topicId = body.topic_id;

  if (!["ana", "marcos"].includes(owner) ||
      typeof topicId !== "string") {
    return response({ error: "Dados inválidos" }, 400);
  }

  const { data, error } = await supabase
    .from("notebook_subtopics")
    .select("*")
    .eq("notebook_owner", owner)
    .eq("topic_id", topicId)
    .order("position")
    .order("created_at");

  if (error) throw error;

  return response({ subtopics: data });
}

if (action === "create-subtopic") {
  const owner = body.notebook_owner;
  const topicId = body.topic_id;
  const name = body.name?.trim();

  if (!["ana", "marcos"].includes(owner) ||
      typeof topicId !== "string" ||
      !name) {
    return response({ error: "Dados inválidos" }, 400);
  }

  const { data, error } = await supabase
    .from("notebook_subtopics")
    .insert({
      notebook_owner: owner,
      topic_id: topicId,
      name
    })
    .select()
    .single();

  if (error) throw error;

  return response({ success: true, subtopic: data });
}

if (action === "rename-subtopic") {
  const owner = body.notebook_owner;
  const id = body.id;
  const name = body.name?.trim();

  if (!["ana", "marcos"].includes(owner) ||
      typeof id !== "string" ||
      !name) {
    return response({ error: "Dados inválidos" }, 400);
  }

  const { data, error } = await supabase
    .from("notebook_subtopics")
    .update({ name })
    .eq("id", id)
    .eq("notebook_owner", owner)
    .select()
    .maybeSingle();

  if (error) throw error;
  if (!data) return response({ error: "Subtema não encontrado" }, 404);

  return response({ success: true, subtopic: data });
}

if (action === "delete-subtopic") {
  const owner = body.notebook_owner;
  const id = body.id;

  if (!["ana", "marcos"].includes(owner) ||
      typeof id !== "string") {
    return response({ error: "Dados inválidos" }, 400);
  }

  const { data: subtopic, error: subtopicError } = await supabase
    .from("notebook_subtopics")
    .select("id")
    .eq("id", id)
    .eq("notebook_owner", owner)
    .maybeSingle();

  if (subtopicError) throw subtopicError;
  if (!subtopic) return response({ error: "Subtema não encontrado" }, 404);

  const { data: documents, error: dependencyError } = await supabase
    .from("notebook_documents")
    .select("id, content_html")
    .eq("subtopic_id", id)
    .eq("notebook_owner", owner);

  if (dependencyError) throw dependencyError;

  const documentsWithContent = (documents || []).filter(document => {
    const html = String(document.content_html || "");
    const textContent = html
      .replace(/<img\b[^>]*>/gi, " [imagem] ")
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;|&#160;/gi, " ")
      .trim();

    return textContent.length > 0;
  });

  if (documentsWithContent.length > 0) {
    return response({
      error: "Este caderno possui textos ou imagens vinculados. Remova ou mova esses conteúdos antes de excluir o caderno.",
      dependency_count: documentsWithContent.length,
      dependency_type: "documents"
    }, 409);
  }

  // O frontend cria um documento vazio como estrutura inicial do caderno.
  // Removemos somente esses documentos vazios antes de remover o subtema.
  const emptyDocumentIds = (documents || []).map(document => document.id);
  if (emptyDocumentIds.length > 0) {
    const { error: emptyDeleteError } = await supabase
      .from("notebook_documents")
      .delete()
      .in("id", emptyDocumentIds)
      .eq("notebook_owner", owner);

    if (emptyDeleteError) throw emptyDeleteError;
  }

  const { data, error } = await supabase
    .from("notebook_subtopics")
    .delete()
    .eq("id", id)
    .eq("notebook_owner", owner)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) return response({ error: "Subtema não encontrado" }, 404);

  return response({ success: true });
}


// ==========================================
// NOTEBOOKS — DOCUMENTOS
// ==========================================

if (action === "list-documents") {
  const owner = body.notebook_owner;
  const subtopicId = body.subtopic_id;

  if (!["ana", "marcos"].includes(owner) ||
      typeof subtopicId !== "string") {
    return response({ error: "Dados inválidos" }, 400);
  }

  const { data, error } = await supabase
    .from("notebook_documents")
    .select("id, subtopic_id, notebook_owner, title, position, created_at, updated_at")
    .eq("notebook_owner", owner)
    .eq("subtopic_id", subtopicId)
    .order("position")
    .order("created_at");

  if (error) throw error;

  return response({ documents: data });
}

if (action === "get-document") {
  const owner = body.notebook_owner;
  const id = body.id;

  if (!["ana", "marcos"].includes(owner) ||
      typeof id !== "string") {
    return response({ error: "Dados inválidos" }, 400);
  }

  const { data, error } = await supabase
    .from("notebook_documents")
    .select("*")
    .eq("id", id)
    .eq("notebook_owner", owner)
    .maybeSingle();

  if (error) throw error;
  if (!data) return response({ error: "Documento não encontrado" }, 404);

  return response({ document: data });
}

if (action === "create-document") {
  const owner = body.notebook_owner;
  const subtopicId = body.subtopic_id;
  const title = body.title?.trim();

  if (!["ana", "marcos"].includes(owner) ||
      typeof subtopicId !== "string" ||
      !title) {
    return response({ error: "Dados inválidos" }, 400);
  }

  const { data, error } = await supabase
    .from("notebook_documents")
    .insert({
      notebook_owner: owner,
      subtopic_id: subtopicId,
      title,
      content_html: ""
    })
    .select()
    .single();

  if (error) throw error;

  return response({ success: true, document: data });
}

if (action === "update-document") {
  const owner = body.notebook_owner;
  const id = body.id;
  const title = body.title?.trim();
  const content = body.content_html;

  if (!["ana", "marcos"].includes(owner) ||
      typeof id !== "string" ||
      !title ||
      typeof content !== "string") {
    return response({ error: "Dados inválidos" }, 400);
  }

  if (content.length > 2_000_000) {
    return response({ error: "Documento muito grande" }, 413);
  }

  const { data, error } = await supabase
    .from("notebook_documents")
    .update({
      title,
      content_html: content,
      updated_at: new Date().toISOString()
    })
    .eq("id", id)
    .eq("notebook_owner", owner)
    .select()
    .maybeSingle();

  if (error) throw error;
  if (!data) return response({ error: "Documento não encontrado" }, 404);

  return response({ success: true, document: data });
}

if (action === "delete-document") {
  const owner = body.notebook_owner;
  const id = body.id;

  if (!["ana", "marcos"].includes(owner) ||
      typeof id !== "string") {
    return response({ error: "Dados inválidos" }, 400);
  }

  const { data, error } = await supabase
    .from("notebook_documents")
    .delete()
    .eq("id", id)
    .eq("notebook_owner", owner)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) return response({ error: "Documento não encontrado" }, 404);

  return response({ success: true });
}


// ==========================================
// CADERNOS BÍBLICOS — CADERNOS E ASSOCIAÇÕES
// ==========================================

// LISTAR CADERNOS
if (action === "study-list-notebooks") {
  const { data, error } = await supabase
    .from("study_notebooks")
    .select("id, title, description, position, created_at, updated_at")
    .order("position")
    .order("created_at");

  if (error) throw error;

  return response({
    success: true,
    notebooks: data || []
  });
}

// CRIAR CADERNO
if (action === "study-create-notebook") {
  const title = typeof body.title === "string"
    ? body.title.trim()
    : "";

  const description = typeof body.description === "string"
    ? body.description.trim()
    : "";

  if (!title || title.length > 120 || description.length > 1000) {
    return response({ error: "Título ou descrição inválidos" }, 400);
  }

  const { data: existing, error: listError } = await supabase
    .from("study_notebooks")
    .select("position")
    .order("position", { ascending: false })
    .limit(1);

  if (listError) throw listError;

  const nextPosition = existing && existing.length > 0
    ? existing[0].position + 1
    : 0;

  const { data, error } = await supabase
    .from("study_notebooks")
    .insert({
      title,
      description: description || null,
      position: nextPosition
    })
    .select()
    .single();

  if (error) throw error;

  return response({
    success: true,
    notebook: data
  });
}

// EDITAR CADERNO
if (action === "study-update-notebook") {
  const id = body.id;
  const title = typeof body.title === "string"
    ? body.title.trim()
    : "";

  const description = typeof body.description === "string"
    ? body.description.trim()
    : "";

  if (
    typeof id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ||
    !title ||
    title.length > 120 ||
    description.length > 1000
  ) {
    return response({ error: "Dados inválidos" }, 400);
  }

  const { data, error } = await supabase
    .from("study_notebooks")
    .update({
      title,
      description: description || null,
      updated_at: new Date().toISOString()
    })
    .eq("id", id)
    .select()
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    return response({ error: "Caderno não encontrado" }, 404);
  }

  return response({
    success: true,
    notebook: data
  });
}

// EXCLUIR CADERNO
if (action === "study-delete-notebook") {
  const id = body.id;

  if (
    typeof id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    return response({ error: "ID inválido" }, 400);
  }

  if (body.confirm !== true) {
    return response({
      error: "A exclusão exige confirmação",
      confirmation_required: true
    }, 400);
  }

  const { data, error } = await supabase
    .from("study_notebooks")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    return response({ error: "Caderno não encontrado" }, 404);
  }

  // A relação study_notebook_notes é removida automaticamente
  // pela FK ON DELETE CASCADE. Os estudos permanecem salvos.

  return response({ success: true });
}

// LISTAR ESTUDOS DE UM CADERNO
if (action === "study-list-notebook-notes") {
  const notebookId = body.notebook_id;

  if (
    typeof notebookId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(notebookId)
  ) {
    return response({ error: "ID do caderno inválido" }, 400);
  }

  const { data: notebook, error: notebookError } = await supabase
    .from("study_notebooks")
    .select("id")
    .eq("id", notebookId)
    .maybeSingle();

  if (notebookError) throw notebookError;

  if (!notebook) {
    return response({ error: "Caderno não encontrado" }, 404);
  }

  const { data, error } = await supabase
    .from("study_notebook_notes")
    .select(`
      note_id,
      position,
      created_at,
      study_notes (
        id,
        title,
        study_type,
        updated_at
      )
    `)
    .eq("notebook_id", notebookId)
    .order("position")
    .order("created_at");

  if (error) throw error;

  return response({
    success: true,
    notes: data || []
  });
}

// VINCULAR ESTUDO A CADERNO
if (action === "study-link-note") {
  const notebookId = body.notebook_id;
  const noteId = body.note_id;

  const validUuid = (value: unknown) =>
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

  if (!validUuid(notebookId) || !validUuid(noteId)) {
    return response({ error: "IDs inválidos" }, 400);
  }

  const { data: notebook, error: notebookError } = await supabase
    .from("study_notebooks")
    .select("id")
    .eq("id", notebookId)
    .maybeSingle();

  if (notebookError) throw notebookError;

  if (!notebook) {
    return response({ error: "Caderno não encontrado" }, 404);
  }

  const { data: note, error: noteError } = await supabase
    .from("study_notes")
    .select("id")
    .eq("id", noteId)
    .maybeSingle();

  if (noteError) throw noteError;

  if (!note) {
    return response({ error: "Estudo não encontrado" }, 404);
  }

  // Evita associações duplicadas.
  const { data: existing, error: existingError } = await supabase
    .from("study_notebook_notes")
    .select("notebook_id, note_id, position")
    .eq("notebook_id", notebookId)
    .eq("note_id", noteId)
    .maybeSingle();

  if (existingError) throw existingError;

  if (existing) {
    return response({
      success: true,
      already_linked: true,
      association: existing
    });
  }

  const { data: positions, error: positionsError } = await supabase
    .from("study_notebook_notes")
    .select("position")
    .eq("notebook_id", notebookId)
    .order("position", { ascending: false })
    .limit(1);

  if (positionsError) throw positionsError;

  const nextPosition = positions && positions.length > 0
    ? positions[0].position + 1
    : 0;

  const { data, error } = await supabase
    .from("study_notebook_notes")
    .insert({
      notebook_id: notebookId,
      note_id: noteId,
      position: nextPosition
    })
    .select()
    .single();

  if (error) throw error;

  return response({
    success: true,
    association: data
  });
}

// REMOVER ESTUDO DE UM CADERNO
if (action === "study-unlink-note") {
  const notebookId = body.notebook_id;
  const noteId = body.note_id;

  const validUuid = (value: unknown) =>
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

  if (!validUuid(notebookId) || !validUuid(noteId)) {
    return response({ error: "IDs inválidos" }, 400);
  }

  const { data, error } = await supabase
    .from("study_notebook_notes")
    .delete()
    .eq("notebook_id", notebookId)
    .eq("note_id", noteId)
    .select("notebook_id, note_id")
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    return response({ error: "Vínculo não encontrado" }, 404);
  }

  // Importante: somente a associação é removida.
  // O registro em study_notes permanece intacto.

  return response({ success: true });
}


 // ==========================================
 // CADERNOS BÍBLICOS — ESTUDOS E REFERÊNCIAS
 // ==========================================

 // VALIDADORES AUXILIARES
 const studyValidUuid = (value: unknown): value is string =>
   typeof value === "string" &&
   /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

 const studyContentFields = [
   "understandings_html",
   "about_god_html",
   "about_us_html",
   "applications_html",
   "questions_html",
   "free_notes_html"
 ] as const;

 function studyValidateReferences(
   references: unknown,
   studyType: string
 ): { valid: boolean; references?: any[]; error?: string } {
   if (!Array.isArray(references) || references.length === 0) {
     return { valid: false, error: "Informe ao menos uma referência bíblica" };
   }

   const normalized = [];

   for (const reference of references) {
     if (
       !reference ||
       typeof reference.book !== "string" ||
       !reference.book.trim() ||
       reference.book.trim().length > 80 ||
       !Number.isInteger(reference.chapter) ||
       !Number.isInteger(reference.start_verse) ||
       !Number.isInteger(reference.end_verse) ||
       reference.chapter < 1 ||
       reference.start_verse < 1 ||
       reference.end_verse < reference.start_verse
     ) {
       return { valid: false, error: "Uma ou mais referências são inválidas" };
     }

     normalized.push({
       book: reference.book.trim(),
       chapter: reference.chapter,
       start_verse: reference.start_verse,
       end_verse: reference.end_verse
     });
   }

   if (studyType === "passage" && normalized.length !== 1) {
     return {
       valid: false,
       error: "Um estudo de passagem deve possuir exatamente uma referência"
     };
   }

   const totalVerses = normalized.reduce(
     (total, reference) =>
       total + reference.end_verse - reference.start_verse + 1,
     0
   );

   if (studyType === "connection" && totalVerses < 2) {
     return {
       valid: false,
       error: "Uma conexão bíblica precisa incluir pelo menos dois versículos"
     };
   }

   return { valid: true, references: normalized };
 }

 // CRIAR ESTUDO
 if (action === "study-create-note") {
   const title = typeof body.title === "string"
     ? body.title.trim()
     : "";

   const studyType = body.study_type;
   const notebookIds = body.notebook_ids;

   if (
     !["passage", "connection"].includes(studyType) ||
     !Array.isArray(notebookIds) ||
     notebookIds.length === 0 ||
     !notebookIds.every(studyValidUuid) ||
     new Set(notebookIds).size !== notebookIds.length ||
     title.length > 180
   ) {
     return response({ error: "Dados inválidos para criar o estudo" }, 400);
   }

   for (const field of studyContentFields) {
     if (
       body[field] !== undefined &&
       (typeof body[field] !== "string" || body[field].length > 2_000_000)
     ) {
       return response({ error: `Conteúdo inválido: ${field}` }, 400);
     }
   }

   const referenceValidation = studyValidateReferences(
     body.references,
     studyType
   );

   if (!referenceValidation.valid) {
     return response({ error: referenceValidation.error }, 400);
   }

   const { data: notebooks, error: notebooksError } = await supabase
     .from("study_notebooks")
     .select("id")
     .in("id", notebookIds);

   if (notebooksError) throw notebooksError;

   if (!notebooks || notebooks.length !== notebookIds.length) {
     return response({ error: "Um ou mais cadernos não foram encontrados" }, 404);
   }

   const notePayload: Record<string, any> = {
     title: title || null,
     study_type: studyType
   };

   for (const field of studyContentFields) {
     notePayload[field] = body[field] ?? "";
   }

   const { data: note, error: noteError } = await supabase
     .from("study_notes")
     .insert(notePayload)
     .select()
     .single();

   if (noteError) throw noteError;

   const associations = notebookIds.map((notebookId: string) => ({
     notebook_id: notebookId,
     note_id: note.id
   }));

   const { error: associationError } = await supabase
     .from("study_notebook_notes")
     .insert(associations);

   if (associationError) {
     await supabase.from("study_notes").delete().eq("id", note.id);
     throw associationError;
   }

   const references = referenceValidation.references!.map(reference => ({
     ...reference,
     note_id: note.id
   }));

   const { error: referencesError } = await supabase
     .from("study_note_references")
     .insert(references);

   if (referencesError) {
     await supabase.from("study_notes").delete().eq("id", note.id);
     throw referencesError;
   }

   return response({
     success: true,
     note,
     notebook_ids: notebookIds,
     references
   });
 }

 // CONSULTAR ESTUDO
 if (action === "study-get-note") {
   const id = body.id;

   if (!studyValidUuid(id)) {
     return response({ error: "ID do estudo inválido" }, 400);
   }

   const { data: note, error: noteError } = await supabase
     .from("study_notes")
     .select("*")
     .eq("id", id)
     .maybeSingle();

   if (noteError) throw noteError;

   if (!note) {
     return response({ error: "Estudo não encontrado" }, 404);
   }

   const { data: references, error: referencesError } = await supabase
     .from("study_note_references")
     .select("*")
     .eq("note_id", id)
     .order("position")
     .order("created_at");

   if (referencesError) throw referencesError;

   const { data: associations, error: associationsError } = await supabase
     .from("study_notebook_notes")
     .select("notebook_id, position")
     .eq("note_id", id)
     .order("position");

   if (associationsError) throw associationsError;

   return response({
     success: true,
     note,
     references: references || [],
     notebook_ids: (associations || []).map(item => item.notebook_id)
   });
 }

 // EDITAR ESTUDO
 if (action === "study-update-note") {
   const id = body.id;

   if (!studyValidUuid(id)) {
     return response({ error: "ID do estudo inválido" }, 400);
   }

   const { data: existingNote, error: findError } = await supabase
     .from("study_notes")
     .select("*")
     .eq("id", id)
     .maybeSingle();

   if (findError) throw findError;

   if (!existingNote) {
     return response({ error: "Estudo não encontrado" }, 404);
   }

   const studyType = body.study_type ?? existingNote.study_type;

   if (!["passage", "connection"].includes(studyType)) {
     return response({ error: "Tipo de estudo inválido" }, 400);
   }

   const updatePayload: Record<string, any> = {
     study_type: studyType,
     updated_at: new Date().toISOString()
   };

   if (body.title !== undefined) {
     if (typeof body.title !== "string" || body.title.trim().length > 180) {
       return response({ error: "Título inválido" }, 400);
     }

     updatePayload.title = body.title.trim() || null;
   }

   for (const field of studyContentFields) {
     if (body[field] !== undefined) {
       if (
         typeof body[field] !== "string" ||
         body[field].length > 2_000_000
       ) {
         return response({ error: `Conteúdo inválido: ${field}` }, 400);
       }

       updatePayload[field] = body[field];
     }
   }

   let oldReferences: any[] = [];
   let newReferences: any[] | null = null;

   if (body.references !== undefined || body.study_type !== undefined) {
     const { data, error } = await supabase
       .from("study_note_references")
       .select("*")
       .eq("note_id", id)
       .order("position")
       .order("created_at");

     if (error) throw error;

     oldReferences = data || [];

     const referencesToValidate = body.references !== undefined
       ? body.references
       : oldReferences;

     const referenceValidation = studyValidateReferences(
       referencesToValidate,
       studyType
     );

     if (!referenceValidation.valid) {
       return response({ error: referenceValidation.error }, 400);
     }

     newReferences = referenceValidation.references!;
   }

   const { data: updatedNote, error: updateError } = await supabase
     .from("study_notes")
     .update(updatePayload)
     .eq("id", id)
     .select()
     .maybeSingle();

   if (updateError) throw updateError;

   if (!updatedNote) {
     return response({ error: "Estudo não encontrado" }, 404);
   }

   if (newReferences !== null) {
     const { error: deleteReferencesError } = await supabase
       .from("study_note_references")
       .delete()
       .eq("note_id", id);

     if (deleteReferencesError) throw deleteReferencesError;

     const referencesToInsert = newReferences.map((reference, index) => ({
       ...reference,
       note_id: id,
       position: index
     }));

     const { error: insertReferencesError } = await supabase
       .from("study_note_references")
       .insert(referencesToInsert);

     if (insertReferencesError) {
       // Restaura as referências anteriores caso a substituição falhe.
       const restoredReferences = oldReferences.map(reference => {
         const { id: referenceId, created_at, ...rest } = reference;
         return rest;
       });

       if (restoredReferences.length > 0) {
         const { error: restoreError } = await supabase
           .from("study_note_references")
           .insert(restoredReferences);

         if (restoreError) console.error("Erro ao restaurar referências:", restoreError);
       }

       throw insertReferencesError;
     }
   }

   return response({
     success: true,
     note: updatedNote,
     references: newReferences
   });
 }

 // EXCLUIR ESTUDO
 if (action === "study-delete-note") {
   const id = body.id;

   if (!studyValidUuid(id)) {
     return response({ error: "ID do estudo inválido" }, 400);
   }

   if (body.confirm !== true) {
     return response({
       error: "A exclusão exige confirmação",
       confirmation_required: true
     }, 400);
   }

   const { data, error } = await supabase
     .from("study_notes")
     .delete()
     .eq("id", id)
     .select("id")
     .maybeSingle();

   if (error) throw error;

   if (!data) {
     return response({ error: "Estudo não encontrado" }, 404);
   }

   // As referências e associações são removidas pelas FKs
   // ON DELETE CASCADE. O estudo é excluído definitivamente.

   return response({ success: true });
 }

 // ADICIONAR REFERÊNCIA A UM ESTUDO
 if (action === "study-add-reference") {
   const noteId = body.note_id;

   if (!studyValidUuid(noteId)) {
     return response({ error: "ID do estudo inválido" }, 400);
   }

   const { data: note, error: noteError } = await supabase
     .from("study_notes")
     .select("id, study_type")
     .eq("id", noteId)
     .maybeSingle();

   if (noteError) throw noteError;

   if (!note) {
     return response({ error: "Estudo não encontrado" }, 404);
   }

   const { data: currentReferences, error: currentError } = await supabase
     .from("study_note_references")
     .select("id, book, chapter, start_verse, end_verse, position")
     .eq("note_id", noteId)
     .order("position");

   if (currentError) throw currentError;

   const allReferences = [
     ...(currentReferences || []),
     body.reference
   ];

   const validation = studyValidateReferences(
     allReferences,
     note.study_type
   );

   if (!validation.valid) {
     return response({ error: validation.error }, 400);
   }

   const { data: positions, error: positionsError } = await supabase
     .from("study_note_references")
     .select("position")
     .eq("note_id", noteId)
     .order("position", { ascending: false })
     .limit(1);

   if (positionsError) throw positionsError;

   const nextPosition = positions && positions.length > 0
     ? positions[0].position + 1
     : 0;

   const reference = validation.references![validation.references!.length - 1];

   const { data, error } = await supabase
     .from("study_note_references")
     .insert({
       ...reference,
       note_id: noteId,
       position: nextPosition
     })
     .select()
     .single();

   if (error) throw error;

   await supabase
     .from("study_notes")
     .update({ updated_at: new Date().toISOString() })
     .eq("id", noteId);

   return response({
     success: true,
     reference: data
   });
 }

 // REMOVER REFERÊNCIA DE UM ESTUDO
 if (action === "study-remove-reference") {
   const noteId = body.note_id;
   const referenceId = body.reference_id;

   if (!studyValidUuid(noteId) || !studyValidUuid(referenceId)) {
     return response({ error: "IDs inválidos" }, 400);
   }

   const { data: note, error: noteError } = await supabase
     .from("study_notes")
     .select("id, study_type")
     .eq("id", noteId)
     .maybeSingle();

   if (noteError) throw noteError;

   if (!note) {
     return response({ error: "Estudo não encontrado" }, 404);
   }

   const { data: references, error: referencesError } = await supabase
     .from("study_note_references")
     .select("id, book, chapter, start_verse, end_verse, position")
     .eq("note_id", noteId)
     .order("position");

   if (referencesError) throw referencesError;

   const remainingReferences = (references || [])
     .filter(reference => reference.id !== referenceId);

   if (remainingReferences.length === (references || []).length) {
     return response({ error: "Referência não encontrada" }, 404);
   }

   const validation = studyValidateReferences(
     remainingReferences,
     note.study_type
   );

   if (!validation.valid) {
     return response({
       error: "Não é possível remover esta referência: " + validation.error
     }, 409);
   }

   const { data, error } = await supabase
     .from("study_note_references")
     .delete()
     .eq("id", referenceId)
     .eq("note_id", noteId)
     .select("id")
     .maybeSingle();

   if (error) throw error;

   if (!data) {
     return response({ error: "Referência não encontrada" }, 404);
   }

   await supabase
     .from("study_notes")
     .update({ updated_at: new Date().toISOString() })
     .eq("id", noteId);

   return response({ success: true });
 }


// ==========================================
// COLEÇÕES — LINKS
// ==========================================

const categoriasValidas = [
  "cursos",
  "livros",
  "treinos",
  "sites"
];

if (action === "list-collection") {
  const category = body.category;

  if (!categoriasValidas.includes(category)) {
    return response({ error: "Categoria inválida" }, 400);
  }

  const { data, error } = await supabase
    .from("collections")
    .select("*")
    .eq("category", category)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return response({ items: data });
}

if (action === "create-collection-item") {
  const category = body.category;
  const title = body.title?.trim();
  const url = body.url?.trim();
  const description = body.description?.trim() || null;

  if (!categoriasValidas.includes(category) ||
      !title ||
      !url) {
    return response({ error: "Dados inválidos" }, 400);
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(url);
  } catch {
    return response({ error: "URL inválida" }, 400);
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    return response({ error: "A URL precisa usar HTTP ou HTTPS" }, 400);
  }

  const { data, error } = await supabase
    .from("collections")
    .insert({
      category,
      title,
      url: parsedUrl.href,
      description
    })
    .select()
    .single();

  if (error) throw error;

  return response({ success: true, item: data });
}

if (action === "update-collection-item") {
  const id = body.id;
  const category = body.category;
  const title = body.title?.trim();
  const url = body.url?.trim();
  const description = body.description?.trim() || null;

  if (typeof id !== "string" ||
      !categoriasValidas.includes(category) ||
      !title ||
      !url) {
    return response({ error: "Dados inválidos" }, 400);
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(url);
  } catch {
    return response({ error: "URL inválida" }, 400);
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    return response({ error: "A URL precisa usar HTTP ou HTTPS" }, 400);
  }

  const { data, error } = await supabase
    .from("collections")
    .update({
      title,
      url: parsedUrl.href,
      description,
      updated_at: new Date().toISOString()
    })
    .eq("id", id)
    .eq("category", category)
    .select()
    .maybeSingle();

  if (error) throw error;
  if (!data) return response({ error: "Item não encontrado" }, 404);

  return response({ success: true, item: data });
}

if (action === "delete-collection-item") {
  const id = body.id;
  const category = body.category;

  if (typeof id !== "string" ||
      !categoriasValidas.includes(category)) {
    return response({ error: "Dados inválidos" }, 400);
  }

  const { data, error } = await supabase
    .from("collections")
    .delete()
    .eq("id", id)
    .eq("category", category)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) return response({ error: "Item não encontrado" }, 404);

  return response({ success: true });
}

// LISTAR MEMÓRIAS
if (action === "list") {
  const { data, error } = await supabase
    .from("memories")
    .select("id, title, description, memory_date, image_path, created_at")
    .order("memory_date", { ascending: false });

  if (error) throw error;

  const memories = await Promise.all(
    data.map(async (memory) => {
      if (!memory.image_path) {
        return { ...memory, image_url: null };
      }

      const { data: image, error: imageError } = await supabase
        .storage
        .from("memories")
        .createSignedUrl(memory.image_path, 60 * 60);

      if (imageError) throw imageError;

      return {
        ...memory,
        image_url: image.signedUrl
      };
    })
  );

  return response({ memories });
}

    // ADICIONAR MEMÓRIA
  if (action === "create") {
  const title = body.title?.trim();
  const description = body.description?.trim() || null;
  const memoryDate = body.memory_date;
  const imageBase64 = body.image;
  const imageType = body.image_type;

  if (
    typeof title !== "string" ||
    !title ||
    typeof memoryDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(memoryDate)
  ) {
    return response({ error: "Dados inválidos" }, 400);
  }

  let imagePath = null;

  if (imageBase64 && imageType) {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(imageType)) {
      return response({ error: "Formato de imagem inválido" }, 400);
    }

    const imageData = Uint8Array.from(
      atob(imageBase64),
      char => char.charCodeAt(0)
    );

    const extension = imageType.split("/")[1];
    imagePath = `${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase
      .storage
      .from("memories")
      .upload(imagePath, imageData, {
        contentType: imageType,
        upsert: false
      });

    if (uploadError) throw uploadError;
  }

  const { data, error } = await supabase
    .from("memories")
    .insert({
      title,
      description,
      memory_date: memoryDate,
      image_path: imagePath
    })
    .select()
    .single();

  if (error) {
    if (imagePath) {
      await supabase.storage.from("memories").remove([imagePath]);
    }

    throw error;
  }

  return response({ success: true, memory: data });
}



    // EDITAR MEMÓRIA
    if (action === "update-memory") {
      const id = body.id;
      const title = body.title?.trim();
      const description = body.description?.trim() || null;
      const memoryDate = body.memory_date;
      const imageBase64 = body.image;
      const imageType = body.image_type;
      const removeImage = body.remove_image === true;

      if (
        typeof id !== "string" ||
        typeof title !== "string" || !title ||
        typeof memoryDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(memoryDate) ||
        ((imageBase64 && !imageType) || (!imageBase64 && imageType))
      ) {
        return response({ error: "Dados inválidos" }, 400);
      }

      const { data: existing, error: findError } = await supabase
        .from("memories")
        .select("id, image_path")
        .eq("id", id)
        .maybeSingle();

      if (findError) throw findError;
      if (!existing) return response({ error: "Memória não encontrada" }, 404);

      let newImagePath = null;
      if (imageBase64 && imageType) {
        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
        if (!allowedTypes.includes(imageType)) {
          return response({ error: "Formato de imagem inválido" }, 400);
        }

        const imageData = Uint8Array.from(atob(imageBase64), char => char.charCodeAt(0));
        if (!imageData.length || imageData.length > 4 * 1024 * 1024) {
          return response({ error: "Imagem vazia ou maior que 4 MB" }, 413);
        }

        const extension = imageType.split("/")[1];
        newImagePath = `${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from("memories")
          .upload(newImagePath, imageData, { contentType: imageType, upsert: false });

        if (uploadError) throw uploadError;
      }

      const nextImagePath = newImagePath || (removeImage ? null : existing.image_path);
      const { data, error } = await supabase
        .from("memories")
        .update({
          title,
          description,
          memory_date: memoryDate,
          image_path: nextImagePath
        })
        .eq("id", id)
        .select("id, title, description, memory_date, image_path, created_at")
        .maybeSingle();

      if (error || !data) {
        if (newImagePath) await supabase.storage.from("memories").remove([newImagePath]);
        if (error) throw error;
        return response({ error: "Memória não encontrada" }, 404);
      }

      if (existing.image_path && existing.image_path !== nextImagePath) {
        const { error: cleanupError } = await supabase.storage
          .from("memories")
          .remove([existing.image_path]);
        if (cleanupError) console.error("Não foi possível remover a imagem antiga da memória:", cleanupError);
      }

      return response({ success: true, memory: data });
    }

    // LISTAR POEMAS
    if (action === "list-poems") {
      const { data, error } = await supabase
        .from("poems")
        .select("id, title, content, image_path")
        .order("title", { ascending: true });

      if (error) throw error;

      const poems = await Promise.all(
        data.map(async (poem) => {
          if (!poem.image_path) {
            return { ...poem, image_url: null };
          }

          const { data: image, error: imageError } = await supabase
            .storage
            .from("poems")
            .createSignedUrl(poem.image_path, 60 * 60);

          if (imageError) throw imageError;

          return {
            ...poem,
            image_url: image.signedUrl
          };
        })
      );

      return response({ poems });
    }

        // ADICIONAR POEMA
    if (action === "create-poem") {
      const title = body.title?.trim();
      const content = body.content?.trim();
      const imageBase64 = body.image;
      const imageType = body.image_type;

      if (
        typeof title !== "string" ||
        !title ||
        typeof content !== "string" ||
        !content
      ) {
        return response({ error: "Dados inválidos" }, 400);
      }

      if (
        (imageBase64 && !imageType) ||
        (!imageBase64 && imageType)
      ) {
        return response({ error: "Dados da imagem incompletos" }, 400);
      }

      let imagePath = null;

      if (imageBase64 && imageType) {
        const allowedTypes = [
          "image/jpeg",
          "image/png",
          "image/webp"
        ];

        if (!allowedTypes.includes(imageType)) {
          return response({ error: "Formato de imagem inválido" }, 400);
        }

        const imageData = Uint8Array.from(
          atob(imageBase64),
          char => char.charCodeAt(0)
        );

        const extension = imageType.split("/")[1];
        imagePath = `${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } = await supabase
          .storage
          .from("poems")
          .upload(imagePath, imageData, {
            contentType: imageType,
            upsert: false
          });

        if (uploadError) throw uploadError;
      }

      const { data, error } = await supabase
        .from("poems")
        .insert({
          title,
          content,
          image_path: imagePath
        })
        .select()
        .single();

      if (error) {
        if (imagePath) {
          await supabase.storage.from("poems").remove([imagePath]);
        }

        throw error;
      }

      let imageUrl = null;

      if (imagePath) {
        const { data: image, error: imageError } = await supabase
          .storage
          .from("poems")
          .createSignedUrl(imagePath, 60 * 60);

        if (imageError) throw imageError;

        imageUrl = image.signedUrl;
      }

      return response({
        success: true,
        poem: {
          ...data,
          image_url: imageUrl
        }
      });
    }



    // EDITAR POEMA
    if (action === "update-poem") {
      const id = body.id;
      const title = body.title?.trim();
      const content = body.content?.trim();
      const imageBase64 = body.image;
      const imageType = body.image_type;
      const removeImage = body.remove_image === true;

      if (
        typeof id !== "string" ||
        typeof title !== "string" || !title ||
        typeof content !== "string" || !content ||
        ((imageBase64 && !imageType) || (!imageBase64 && imageType))
      ) {
        return response({ error: "Dados inválidos" }, 400);
      }

      const { data: existing, error: findError } = await supabase
        .from("poems")
        .select("id, image_path")
        .eq("id", id)
        .maybeSingle();

      if (findError) throw findError;
      if (!existing) return response({ error: "Poema não encontrado" }, 404);

      let newImagePath = null;
      if (imageBase64 && imageType) {
        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
        if (!allowedTypes.includes(imageType)) {
          return response({ error: "Formato de imagem inválido" }, 400);
        }

        const imageData = Uint8Array.from(atob(imageBase64), char => char.charCodeAt(0));
        if (!imageData.length || imageData.length > 4 * 1024 * 1024) {
          return response({ error: "Imagem vazia ou maior que 4 MB" }, 413);
        }

        const extension = imageType.split("/")[1];
        newImagePath = `${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from("poems")
          .upload(newImagePath, imageData, { contentType: imageType, upsert: false });

        if (uploadError) throw uploadError;
      }

      const nextImagePath = newImagePath || (removeImage ? null : existing.image_path);
      let imageUrl = null;

      if (nextImagePath) {
        const { data: image, error: imageError } = await supabase.storage
          .from("poems")
          .createSignedUrl(nextImagePath, 60 * 60);

        if (imageError) {
          if (newImagePath) await supabase.storage.from("poems").remove([newImagePath]);
          throw imageError;
        }
        imageUrl = image.signedUrl;
      }

      const { data, error } = await supabase
        .from("poems")
        .update({ title, content, image_path: nextImagePath })
        .eq("id", id)
        .select("id, title, content, image_path")
        .maybeSingle();

      if (error || !data) {
        if (newImagePath) await supabase.storage.from("poems").remove([newImagePath]);
        if (error) throw error;
        return response({ error: "Poema não encontrado" }, 404);
      }

      if (existing.image_path && existing.image_path !== nextImagePath) {
        const { error: cleanupError } = await supabase.storage
          .from("poems")
          .remove([existing.image_path]);
        if (cleanupError) console.error("Não foi possível remover a imagem antiga do poema:", cleanupError);
      }

      return response({ success: true, poem: { ...data, image_url: imageUrl } });
    }

    // EXCLUIR POEMA
    if (action === "delete-poem") {
      const id = body.id;
      if (typeof id !== "string") return response({ error: "ID inválido" }, 400);

      const { data: existing, error: findError } = await supabase
        .from("poems")
        .select("id, image_path")
        .eq("id", id)
        .maybeSingle();

      if (findError) throw findError;
      if (!existing) return response({ error: "Poema não encontrado" }, 404);

      const { data, error } = await supabase
        .from("poems")
        .delete()
        .eq("id", id)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      if (!data) return response({ error: "Poema não encontrado" }, 404);

      if (existing.image_path) {
        const { error: cleanupError } = await supabase.storage
          .from("poems")
          .remove([existing.image_path]);
        if (cleanupError) console.error("Não foi possível remover a imagem do poema:", cleanupError);
      }

      return response({ success: true });
    }

    // EXCLUIR MEMÓRIA
    if (action === "delete") {
      const id = body.id;

      if (typeof id !== "string") {
        return response({ error: "ID inválido" }, 400);
      }

      const { data: existing, error: findError } = await supabase
        .from("memories")
        .select("id, image_path")
        .eq("id", id)
        .maybeSingle();

      if (findError) throw findError;
      if (!existing) return response({ error: "Memória não encontrada" }, 404);

      const { data, error } = await supabase
        .from("memories")
        .delete()
        .eq("id", id)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      if (!data) return response({ error: "Memória não encontrada" }, 404);

      if (existing.image_path) {
        const { error: cleanupError } = await supabase.storage
          .from("memories")
          .remove([existing.image_path]);
        if (cleanupError) console.error("Não foi possível remover a imagem da memória:", cleanupError);
      }

      return response({ success: true });
    }

    return response({ error: "Ação desconhecida" }, 400);

  } catch (error) {
    console.error(error);
    return response({ error: "Erro interno do servidor" }, 500);
  }
});