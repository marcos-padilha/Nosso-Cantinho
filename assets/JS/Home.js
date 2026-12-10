const dialog = document.getElementById("content-dialog");
const closeDialog = document.getElementById("close-dialog");
const dialogTitle = document.getElementById("dialog-title");
const dialogContent = document.getElementById("dialog-div");
const dialogDate = document.getElementById("dialog-date");

const adicionarPoemaBtn = document.getElementById("adicionar-poema");
const listaPoemas = document.getElementById("lista-poemas");
const formularioPoema = document.getElementById("form-poema");
const voltarFormularioBtn = document.getElementById("voltar-form-poema");
const poemaSelecionado = document.getElementById("poema-selecionado");
const voltarPoemasBtn = document.getElementById("voltar-poemas");
const poemaTitulo = document.getElementById("poema-titulo");
const poemaImagem = document.getElementById("poema-imagem");
const poemaTexto = document.getElementById("poema-texto");

const cardsBox = document.querySelector(".cards-box");




cardsBox.addEventListener("click", async function(event) {
    const button = event.target.closest("button[data-section]");
    if (!button) return;
    const section = button.dataset.section;
    dialogTitle.textContent = button.textContent;


if (section === "poemas") {
    dialogDate.style.display = "none";
    dialog.showModal();
    await abrirColecaoPoemas();
    } else {
        const hoje = new Date();
        dialogDate.textContent = hoje.toLocaleDateString("pt-BR");
        adicionarPoemaBtn.style.display = "none";
        listaPoemas.style.display = "none";
        formularioPoema.style.display = "none";
        poemaSelecionado.style.display = "none";
        dialogDate.style.display = "block";
        dialog.showModal();
    }
});

closeDialog.addEventListener("click", function() {
    dialog.close();
});

// 9 - LISTAR POEMAS
async function carregarPoemas() {
    try {
        const resultado = await requisicao("list-poems");

        return resultado.poems;

    } catch (erro) {
        console.error("Erro ao carregar poemas:", erro);
        alert("Não foi possível carregar os poemas.");

        return [];
    }
}

async function prepararImagem(arquivo) {
    if (!arquivo) {
        return {
            image: null,
            image_type: null
        };
    }

    const imagemDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;

        reader.readAsDataURL(arquivo);
    });

    return {
        image: imagemDataUrl.split(",")[1],
        image_type: arquivo.type
    };
}

// 10 - ADICIONAR POEMA
async function adicionarPoema(titulo, conteudo, arquivoImagem = null) {
    try {
        const imagem = await prepararImagem(arquivoImagem);

        const resultado = await requisicao("create-poem", {
            title: titulo,
            content: conteudo,
            image: imagem.image,
            image_type: imagem.image_type
        });

        alert("Poema adicionado com sucesso!");

        return resultado.poem;

    } catch (erro) {
        console.error("Erro ao adicionar poema:", erro);
        alert("Não foi possível adicionar o poema: " + erro.message);

        return null;
    }
}

// 11 - EXIBIR POEMA
function exibirPoema(poema, tituloElemento, textoElemento, imagemElemento) {
    if (!poema || !tituloElemento || !textoElemento || !imagemElemento) {
        return;
    }
    adicionarPoemaBtn.style.display = "none";
    tituloElemento.textContent = poema.title;
    textoElemento.textContent = poema.content;

    if (poema.image_url) {
        imagemElemento.src = poema.image_url;
        imagemElemento.alt = poema.title;
        imagemElemento.style.display = "block";
    } else {
        imagemElemento.removeAttribute("src");
        imagemElemento.style.display = "none";
    }
}

// 12 - CRIAR LISTA DE POEMAS
function criarListaPoemas(poemas) {
    listaPoemas.innerHTML = "";

    poemas.forEach(poema => {
        const li = document.createElement("li");

        li.textContent = poema.title;
        li.addEventListener("click", () => {
            exibirPoema(
                poema,
                poemaTitulo,
                poemaTexto,
                poemaImagem
            );

            listaPoemas.style.display = "none";
            poemaSelecionado.style.display = "block";
        });

        listaPoemas.append(li);
    });
}

// 13 - ABRIR COLEÇÃO DE POEMAS
async function abrirColecaoPoemas() {
    dialogDate.style.display = "none";
    adicionarPoemaBtn.style.display = "block";
    formularioPoema.style.display = "none";
    listaPoemas.style.display = "block";
    poemaSelecionado.style.display = "none";

    const poemas = await carregarPoemas();

    criarListaPoemas(poemas);

    if (poemas.length === 0) {
        const li = document.createElement("li");
        li.textContent = "Ainda não há poemas cadastrados.";
        li.style.cursor = "default";
        listaPoemas.append(li);
    }
}

if (adicionarPoemaBtn && formularioPoema) {
    adicionarPoemaBtn.addEventListener("click", () => {
    adicionarPoemaBtn.style.display = "none";        listaPoemas.style.display = "none";
        poemaSelecionado.style.display = "none";
        formularioPoema.style.display = "block";
    });
}

formularioPoema.addEventListener("submit", async function(event) {
    event.preventDefault();

    const titulo = document.getElementById("inputTitulo").value.trim();
    const conteudo = document.getElementById("conteudo-poema").value.trim();
    const imagem = document.getElementById("imagem-poema").files[0];

    const poema = await adicionarPoema(titulo, conteudo, imagem);

    if (!poema) return;

    formularioPoema.reset();
    formularioPoema.style.display = "none";

    await abrirColecaoPoemas();
});

async function iniciarHome() {
    const entrou = await iniciarAutenticacao();

    if (!entrou) return;
}

    iniciarHome();
    voltarPoemasBtn.addEventListener("click", async () => {
        poemaSelecionado.style.display = "none";
        adicionarPoemaBtn.style.display = "block";
        
        await abrirColecaoPoemas();
});

const imagemPoema = document.getElementById("imagem-poema");
const preview = document.getElementById("preview");

imagemPoema.addEventListener("change", function() {
    const arquivo = imagemPoema.files[0];

    if (arquivo) {
        preview.src = URL.createObjectURL(arquivo);
        preview.style.display = "block";
    }
});

voltarFormularioBtn.addEventListener("click", async () => {

    formularioPoema.style.display = "none";

    formularioPoema.reset();

    preview.removeAttribute("src");
    preview.style.display = "none";

    adicionarPoemaBtn.style.display = "block";

    await abrirColecaoPoemas();

});