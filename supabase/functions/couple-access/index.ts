
import { createClient } from "npm:@supabase/supabase-js@2";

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
