const formulario = document.querySelector(".form-data");
const timeline = document.getElementById("data-js");
const inputImg = document.querySelector("#img");
const preview = document.querySelector("#preview");
const removerImagemMemoria = document.getElementById("remover-imagem-memoria");
let memoriaEmEdicao = null;


// 4 - Adicionar na Timeline
function criarMemoria(memoria) {
    const article = document.createElement("article");
    article.classList.add("timeline-item");

    const content = document.createElement("div");
    content.classList.add("timeline-content");

    const h2 = document.createElement("h2");
    h2.textContent = memoria.title;

    const p = document.createElement("p");
    p.textContent = memoria.description || "";

    const time = document.createElement("time");
    time.dateTime = memoria.memory_date;
    time.textContent = memoria.memory_date.split("-").reverse().join("/");

    content.append(h2, p);

if (memoria.image_url) {
    const img = document.createElement("img");

    img.src = memoria.image_url;
    img.alt = memoria.title;

    img.loading = "lazy";
    img.decoding = "async";

    content.append(img);
}
    const actions = document.createElement("div");
    actions.className = "memory-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "✏️";
    editButton.title = "Editar memória";
    editButton.setAttribute("aria-label", "Editar memória");
    editButton.addEventListener("click", () => iniciarEdicaoMemoria(memoria));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "🗑️";
    deleteButton.title = "Excluir memória";
    deleteButton.setAttribute("aria-label", "Excluir memória");
    deleteButton.addEventListener("click", () => excluirMemoria(memoria));

    actions.append(editButton, deleteButton);
    content.append(actions);
    article.append(content, time);

    timeline.append(article);
}

// 5 - Adicionar no banco de dados
async function carregarMemorias() {
    try {
        const resultado = await requisicao("list");

        timeline.innerHTML = "";

        const memoriasOrdenadas = [...resultado.memories].sort(
            (a, b) => a.memory_date.localeCompare(b.memory_date)
        );

        memoriasOrdenadas.forEach(memoria => {
            criarMemoria(memoria);
        });

    } catch (erro) {
        if (erro.message === "Acesso não autorizado") {
            localStorage.removeItem("couple_token");
            localStorage.removeItem("couple_theme");

            sessionToken = null;

            const entrou = await iniciarAutenticacao();

            if (entrou) {
                await carregarMemorias();
            }

            return;
        }

        console.error("Erro ao carregar memórias:", erro);
        alert("Não foi possível carregar as memórias.");
    }
}

// 6 - Add memória
formulario.addEventListener("submit", async function(event) {
    event.preventDefault();

    const titulo = document.getElementById("titulo-data").value.trim();
    const descricao = document.getElementById("text-data").value.trim();
    const data = document.getElementById("data").value;
    const imagem = inputImg.files[0];

    if (!titulo || !data) {
        alert("Preencha o título e a data!");
        return;
    }

    try {
        const imagemPayload = await prepararImagemMemoria(imagem);

        if (memoriaEmEdicao) {
            await requisicao("update-memory", {
                id: memoriaEmEdicao.id,
                title: titulo,
                description: descricao,
                memory_date: data,
                image: imagemPayload.image,
                image_type: imagemPayload.image_type,
                remove_image: removerImagemMemoria.checked
            });
            alert("Memória atualizada com sucesso!");
        } else {
            await requisicao("create", {
                title: titulo,
                description: descricao,
                memory_date: data,
                image: imagemPayload.image,
                image_type: imagemPayload.image_type
            });
            alert("Memória adicionada com sucesso!");
        }

        memoriaEmEdicao = null;
        formulario.reset();
        document.getElementById("btn-data").textContent = "Adicionar";
        document.getElementById("cancelar-edicao-memoria").hidden = true;
        preview.removeAttribute("src");
        preview.style.display = "none";
        await carregarMemorias();
    } catch (erro) {
        console.error("Erro ao salvar memória:", erro);
        alert("Não foi possível salvar a memória: " + erro.message);
    }
});

async function prepararImagemMemoria(arquivo) {
    if (!arquivo) return { image: null, image_type: null };

    const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(arquivo);
    });

    return {
        image: dataUrl.split(",")[1],
        image_type: arquivo.type
    };
}

function iniciarEdicaoMemoria(memoria) {
    memoriaEmEdicao = memoria;
    document.getElementById("titulo-data").value = memoria.title || "";
    document.getElementById("text-data").value = memoria.description || "";
    document.getElementById("data").value = memoria.memory_date || "";
    inputImg.value = "";
    removerImagemMemoria.checked = false;
    document.getElementById("btn-data").textContent = "Salvar alterações";
    document.getElementById("cancelar-edicao-memoria").hidden = false;

    if (memoria.image_url) {
        preview.src = memoria.image_url;
        preview.style.display = "block";
    } else {
        preview.removeAttribute("src");
        preview.style.display = "none";
    }

    formulario.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function excluirMemoria(memoria) {
    if (!confirm(`Deseja excluir a memória "${memoria.title}"? Esta ação não poderá ser desfeita.`)) return;

    try {
        await requisicao("delete", { id: memoria.id });
        alert("Memória excluída com sucesso!");
        await carregarMemorias();
    } catch (erro) {
        console.error("Erro ao excluir memória:", erro);
        alert("Não foi possível excluir a memória: " + erro.message);
    }
}

document.getElementById("cancelar-edicao-memoria").addEventListener("click", () => {
    memoriaEmEdicao = null;
    formulario.reset();
    preview.removeAttribute("src");
    preview.style.display = "none";
    document.getElementById("btn-data").textContent = "Adicionar";
    document.getElementById("cancelar-edicao-memoria").hidden = true;
});

// 7 - Preview da imagem
inputImg.addEventListener("change", () => {
    const arquivo = inputImg.files[0];

    if (arquivo) {
        preview.src = URL.createObjectURL(arquivo);
        preview.style.display = "block";
    } else {
        preview.removeAttribute("src");
        preview.style.display = "none";
    }
});

async function iniciarHistoria() {
    const entrou = await iniciarAutenticacao();

    if (!entrou) return;

    await carregarMemorias();
}
    

iniciarHistoria();