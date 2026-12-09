const formulario = document.querySelector(".form-data");
const timeline = document.getElementById("data-js");
const inputImg = document.querySelector("#img");
const preview = document.querySelector("#preview");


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
        let imagemBase64 = null;
        let tipoImagem = null;

        if (imagem) {
            const imagemDataUrl = await new Promise((resolve, reject) => {
                const reader = new FileReader();

                reader.onload = () => resolve(reader.result);
                reader.onerror = reject;

                reader.readAsDataURL(imagem);
            });

            imagemBase64 = imagemDataUrl.split(",")[1];
            tipoImagem = imagem.type;
        }

        const resultado = await requisicao("create", {
            title: titulo,
            description: descricao,
            memory_date: data,
            image: imagemBase64,
            image_type: tipoImagem
        });


        formulario.reset();

        preview.removeAttribute("src");
        preview.style.display = "none";

        alert("Memória adicionada com sucesso!");

        await carregarMemorias();

    } catch (erro) {
        console.error(erro);
        alert("Não foi possível adicionar a memória: " + erro.message);
    }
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