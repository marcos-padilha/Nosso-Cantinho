// DIALOG DOS POEMAS
const dialog = document.getElementById("content-dialog");
const closeDialog = document.getElementById("close-dialog");
const dialogTitle = document.getElementById("dialog-title");
const dialogContent = document.getElementById("dialog-div");
const dialogDate = document.getElementById("dialog-date");

// ELEMENTOS DOS POEMAS
const adicionarPoemaBtn = document.getElementById("adicionar-poema");
const listaPoemas = document.getElementById("lista-poemas");
const formularioPoema = document.getElementById("form-poema");
const voltarFormularioBtn = document.getElementById("voltar-form-poema");
const poemaSelecionado = document.getElementById("poema-selecionado");
const voltarPoemasBtn = document.getElementById("voltar-poemas");
const poemaTitulo = document.getElementById("poema-titulo");
const poemaImagem = document.getElementById("poema-imagem");
const poemaTexto = document.getElementById("poema-texto");

// CARDS
const cardsBox = document.querySelector(".cards-box");

// DIALOG EXCLUSIVO DOS NOTEBOOKS
const notebookDialog = document.getElementById("notebook-dialog");
const closeNotebookDialog = document.getElementById("close-notebook-dialog");
const notebookDialogTitle = document.getElementById("notebook-dialog-title");
const notebookInterface = document.getElementById("notebook-interface");
const addTopicBtn = document.getElementById("add-topic");
const formNewTopic = document.getElementById("form-new-topic");
const inputNewTopic = document.getElementById("input-new-topic");
const cancelNewTopicBtn = document.getElementById("cancel-new-topic");
const topicList = document.getElementById("notebook-topic-list");
const notebookEmpty = document.getElementById("notebook-empty");
const notebookSubtopics = document.getElementById("notebook-subtopics");
const selectedTopicTitle = document.getElementById("selected-topic-title");
const addSubtopicBtn = document.getElementById("add-subtopic");
const formNewSubtopic = document.getElementById("form-new-subtopic");
const inputNewSubtopic = document.getElementById("input-new-subtopic");
const cancelNewSubtopicBtn = document.getElementById("cancel-new-subtopic");
const subtopicList = document.getElementById("notebook-subtopic-list");
const notebookEditorArea = document.getElementById("notebook-editor-area");
const notebookDocumentTitle = document.getElementById("notebook-document-title");
const notebookDocumentContent = document.getElementById("notebook-document-content");
const notebookSaveStatus = document.getElementById("notebook-save-status");
const backSubtopicsBtn = document.getElementById("back-subtopics");

const notebookFontSize = document.getElementById("notebook-font-size");
const notebookTextColor = document.getElementById("notebook-text-color");
const notebookAddLink = document.getElementById("notebook-add-link");
const notebookAddImageBtn = document.getElementById("notebook-add-image");

const notebookImageInput = document.getElementById("notebook-image-input");

let selectedSubtopic = null;
let currentNotebookDocument = null;
let notebookSaveTimer = null;
let notebookSaveVersion = 0;
let poemaEmEdicao = null;
let poemaSelecionadoAtual = null;

cardsBox.addEventListener("click", async function(event) {
    const button = event.target.closest("button[data-section]");
    if (!button) return;

    const section = button.dataset.section;

    if (section === "poemas") {
        dialogTitle.textContent = button.textContent;
        dialog.showModal();

        await abrirColecaoPoemas();
        return;
    }

    if (section === "ana" || section === "marcos") {
        notebookDialogTitle.textContent = button.textContent;
        notebookInterface.hidden = false;

        notebookDialog.showModal();

        await abrirNotebook(section);
        return;
    }

    const hoje = new Date();

    dialogTitle.textContent = button.textContent;
    dialogDate.textContent = hoje.toLocaleDateString("pt-BR");

    adicionarPoemaBtn.style.display = "none";
    listaPoemas.style.display = "none";
    formularioPoema.style.display = "none";
    poemaSelecionado.style.display = "none";

    dialogDate.style.display = "block";
    dialog.showModal();
});

closeDialog.addEventListener("click", () => {
    dialog.close();
});
closeNotebookDialog.addEventListener("click", () => {
    notebookDialog.close();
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

        const abrir = document.createElement("button");
        abrir.type = "button";
        abrir.className = "poema-list-open";
        abrir.textContent = poema.title;
        abrir.addEventListener("click", () => {
            poemaSelecionadoAtual = poema;
            exibirPoema(poema, poemaTitulo, poemaTexto, poemaImagem);
            listaPoemas.style.display = "none";
            poemaSelecionado.style.display = "block";
        });

        li.append(abrir);
        listaPoemas.append(li);
    });
}

// 13 - ABRIR COLEÇÃO DE POEMAS
async function abrirColecaoPoemas() {
    poemaSelecionadoAtual = null;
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
        poemaEmEdicao = null;
        formularioPoema.reset();
        document.getElementById("preview").removeAttribute("src");
        document.getElementById("preview").style.display = "none";
        document.getElementById("form-poema-submit").textContent = "Salvar poema";
        document.getElementById("remover-imagem-poema").checked = false;
        adicionarPoemaBtn.style.display = "none";
        listaPoemas.style.display = "none";
        poemaSelecionado.style.display = "none";
        formularioPoema.style.display = "block";
    });
}

formularioPoema.addEventListener("submit", async function(event) {
    event.preventDefault();

    const titulo = document.getElementById("inputTitulo").value.trim();
    const conteudo = document.getElementById("conteudo-poema").value.trim();
    const arquivoImagem = document.getElementById("imagem-poema").files[0];
    const removerImagem = document.getElementById("remover-imagem-poema").checked;

    try {
        if (poemaEmEdicao) {
            const imagem = await prepararImagem(arquivoImagem);
            await requisicao("update-poem", {
                id: poemaEmEdicao.id,
                title: titulo,
                content: conteudo,
                image: imagem.image,
                image_type: imagem.image_type,
                remove_image: removerImagem
            });
            alert("Poema atualizado com sucesso!");
        } else {
            const poema = await adicionarPoema(titulo, conteudo, arquivoImagem);
            if (!poema) return;
        }

        poemaEmEdicao = null;
        formularioPoema.reset();
        formularioPoema.style.display = "none";
        await abrirColecaoPoemas();
    } catch (erro) {
        console.error("Erro ao salvar poema:", erro);
        alert("Não foi possível salvar o poema: " + erro.message);
    }
});

document.getElementById("editar-poema").addEventListener("click", () => {
    if (!poemaSelecionadoAtual) return;
    poemaEmEdicao = poemaSelecionadoAtual;
    document.getElementById("inputTitulo").value = poemaEmEdicao.title || "";
    document.getElementById("conteudo-poema").value = poemaEmEdicao.content || "";
    document.getElementById("imagem-poema").value = "";
    document.getElementById("remover-imagem-poema").checked = false;
    document.getElementById("preview").src = poemaEmEdicao.image_url || "";
    document.getElementById("preview").style.display = poemaEmEdicao.image_url ? "block" : "none";
    document.getElementById("form-poema-submit").textContent = "Salvar alterações";
    poemaSelecionado.style.display = "none";
    formularioPoema.style.display = "block";
});

document.getElementById("excluir-poema").addEventListener("click", async () => {
    if (!poemaSelecionadoAtual) return;
    if (!confirm(`Deseja excluir o poema "${poemaSelecionadoAtual.title}"? Esta ação não poderá ser desfeita.`)) return;

    try {
        await requisicao("delete-poem", { id: poemaSelecionadoAtual.id });
        poemaSelecionadoAtual = null;
        alert("Poema excluído com sucesso!");
        await abrirColecaoPoemas();
    } catch (erro) {
        console.error("Erro ao excluir poema:", erro);
        alert("Não foi possível excluir o poema: " + erro.message);
    }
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

    poemaEmEdicao = null;
    formularioPoema.style.display = "none";

    formularioPoema.reset();

    preview.removeAttribute("src");
    preview.style.display = "none";

    adicionarPoemaBtn.style.display = "block";

    await abrirColecaoPoemas();

});

let notebookOwner = null;
let selectedTopic = null;

// Abrir o formulário
addTopicBtn.addEventListener("click", () => {
    formNewTopic.hidden = false;
    inputNewTopic.value = "";
    inputNewTopic.focus();
});

// Cancelar criação
cancelNewTopicBtn.addEventListener("click", () => {
    formNewTopic.hidden = true;
    inputNewTopic.value = "";
});

// Criar tema
formNewTopic.addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = inputNewTopic.value.trim();

    if (!name) return;

    try {
        const resultado = await requisicao("create-topic", {
            notebook_owner: notebookOwner,
            name: name
        });

        formNewTopic.hidden = true;
        inputNewTopic.value = "";

        await carregarTemasNotebook();

    } catch (erro) {
        console.error("Erro ao criar tema:", erro);
        alert("Não foi possível criar o tema: " + erro.message);
    }
});

// Carregar temas
async function carregarTemasNotebook() {
    try {
        const resultado = await requisicao("list-topics", {
            notebook_owner: notebookOwner
        });

        topicList.innerHTML = "";

        resultado.topics.forEach(topic => {
            const li = document.createElement("li");
            li.className = "notebook-topic-row";

            const button = document.createElement("button");
            button.type = "button";
            button.className = "notebook-topic-open";
            button.textContent = topic.name;
            button.addEventListener("click", () => selecionarTema(topic));

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "notebook-item-delete";
            deleteButton.title = `Excluir tema ${topic.name}`;
            deleteButton.setAttribute("aria-label", `Excluir tema ${topic.name}`);
            deleteButton.textContent = "🗑";
            deleteButton.addEventListener("click", () => excluirTema(topic));

            li.append(button, deleteButton);
            topicList.appendChild(li);
        });

    } catch (erro) {
        console.error("Erro ao carregar temas:", erro);
        alert("Não foi possível carregar os temas.");
    }
}

// Excluir tema sem remover silenciosamente cadernos dependentes.
async function excluirTema(topic) {
    try {
        const resultado = await requisicao("list-subtopics", {
            notebook_owner: notebookOwner,
            topic_id: topic.id
        });
        const dependentes = resultado.subtopics || [];
        if (dependentes.length) {
            alert(`O tema "${topic.name}" possui ${dependentes.length} caderno(s) vinculado(s). Nenhum dado foi excluído. Mova ou exclua os cadernos primeiro.`);
            return;
        }
        if (!confirm(`Deseja excluir o tema "${topic.name}"? Esta ação não poderá ser desfeita.`)) return;

        await requisicao("delete-topic", { notebook_owner: notebookOwner, id: topic.id });

        if (selectedTopic?.id === topic.id) {
            selectedTopic = null;
            selectedSubtopic = null;
            currentNotebookDocument = null;
            notebookSubtopics.hidden = true;
            notebookEditorArea.hidden = true;
            notebookEmpty.hidden = false;
        }
        await carregarTemasNotebook();
        alert("Tema excluído com sucesso!");
    } catch (erro) {
        console.error("Erro ao excluir tema:", erro);
        alert("Não foi possível excluir o tema: " + erro.message);
    }
}


// Abrir o tema selecionado


async function selecionarTema(topic) {
    clearTimeout(notebookSaveTimer);

    if (currentNotebookDocument) {
        await salvarCaderno(notebookSaveVersion);
    }

    selectedTopic = topic;
    selectedSubtopic = null;
    currentNotebookDocument = null;

    notebookEditorArea.hidden = true;
    formNewSubtopic.hidden = true;
    inputNewSubtopic.value = "";

    notebookEmpty.hidden = true;
    notebookSubtopics.hidden = false;

    selectedTopicTitle.textContent = topic.name;

    subtopicList.innerHTML = "";

    await carregarSubtemas(topic.id);
}

// Abrir notebook
async function abrirNotebook(owner) {
    notebookOwner = owner;
    selectedTopic = null;

    notebookEmpty.hidden = false;
    notebookSubtopics.hidden = true;

    document.getElementById("notebook-editor-area").hidden = true;

    await carregarTemasNotebook();
}

/* =========================================
   REDIMENSIONAMENTO DE IMAGENS
========================================= */

notebookDocumentContent.addEventListener("pointerdown", event => {
    const alca = event.target.closest(".notebook-image-resize");

    if (!alca) return;

    event.preventDefault();
    event.stopPropagation();

    const wrapper = alca.closest(".notebook-image-wrapper");
    const imagem = wrapper?.querySelector("img");

    if (!imagem) return;

    redimensionamentoImagem = {
        imagem,
        larguraInicial: imagem.getBoundingClientRect().width,
        posicaoInicial: event.clientX
    };

    alca.setPointerCapture(event.pointerId);
});

notebookDocumentContent.addEventListener("pointermove", event => {
    if (!redimensionamentoImagem) return;

    const {
        imagem,
        larguraInicial,
        posicaoInicial
    } = redimensionamentoImagem;

    const diferenca = event.clientX - posicaoInicial;
    const larguraMaxima = notebookDocumentContent.clientWidth;

    const novaLargura = Math.max(
        60,
        Math.min(larguraMaxima, larguraInicial + diferenca)
    );

    imagem.style.width = `${novaLargura}px`;
    imagem.style.maxWidth = "100%";
    imagem.style.height = "auto";
});

notebookDocumentContent.addEventListener("pointerup", () => {
    if (!redimensionamentoImagem) return;

    redimensionamentoImagem = null;
    agendarSalvamentoCaderno();
});

notebookDocumentContent.addEventListener("pointercancel", () => {
    redimensionamentoImagem = null;
});


/* =================================
   CRIAÇÃO DE SUBTEMAS
================================= */

// Abrir formulário
addSubtopicBtn.addEventListener("click", () => {
    if (!selectedTopic) {
        alert("Selecione um tema primeiro.");
        return;
    }

    formNewSubtopic.hidden = false;
    inputNewSubtopic.value = "";
    inputNewSubtopic.focus();
});

// Cancelar criação
cancelNewSubtopicBtn.addEventListener("click", () => {
    formNewSubtopic.hidden = true;
    inputNewSubtopic.value = "";
});

// Criar subtema
formNewSubtopic.addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = inputNewSubtopic.value.trim();

    if (!name || !selectedTopic || !notebookOwner) {
        return;
    }

    try {
        await requisicao("create-subtopic", {
            notebook_owner: notebookOwner,
            topic_id: selectedTopic.id,
            name: name
        });

        formNewSubtopic.hidden = true;
        inputNewSubtopic.value = "";

        await carregarSubtemas(selectedTopic.id);

    } catch (erro) {
        console.error("Erro ao criar subtema:", erro);
        alert("Não foi possível criar o subtema: " + erro.message);
    }
});


/* =========================================
   LISTAR SUBTEMAS
========================================= */

async function carregarSubtemas(topicId) {
    try {
        const resultado = await requisicao("list-subtopics", {
            notebook_owner: notebookOwner,
            topic_id: topicId
        });

        subtopicList.innerHTML = "";

        const subtemas = resultado.subtopics || [];

        if (subtemas.length === 0) {
            const mensagem = document.createElement("p");
            mensagem.textContent = "Ainda não há cadernos neste tema.";
            subtopicList.appendChild(mensagem);
            return;
        }

        subtemas.forEach(subtopic => {
            const card = document.createElement("div");
            card.className = "notebook-subtopic-card";

            const openButton = document.createElement("button");
            openButton.type = "button";
            openButton.className = "notebook-subtopic-open";
            openButton.textContent = subtopic.name;
            openButton.addEventListener("click", async () => abrirCadernoSubtema(subtopic));

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "notebook-item-delete";
            deleteButton.title = `Excluir caderno ${subtopic.name}`;
            deleteButton.setAttribute("aria-label", `Excluir caderno ${subtopic.name}`);
            deleteButton.textContent = "🗑";
            deleteButton.addEventListener("click", () => excluirSubtema(subtopic));

            card.append(openButton, deleteButton);
            subtopicList.appendChild(card);
        });

    } catch (erro) {
        console.error("Erro ao carregar subtemas:", erro);
        alert("Não foi possível carregar os subtemas.");
    }
}


// Excluir subtema somente quando não houver documentos vinculados.
async function excluirSubtema(subtopic) {
    try {
        const resultado = await requisicao("list-documents", {
            notebook_owner: notebookOwner,
            subtopic_id: subtopic.id
        });
        const documentos = resultado.documents || [];
        let possuiConteudo = false;

        for (const documento of documentos) {
            const detalhe = await requisicao("get-document", {
                notebook_owner: notebookOwner,
                id: documento.id
            });
            const html = String(detalhe.document?.content_html || "");
            const texto = html
                .replace(/<img\b[^>]*>/gi, " [imagem] ")
                .replace(/<[^>]*>/g, " ")
                .replace(/&nbsp;|&#160;/gi, " ")
                .trim();

            if (texto.length > 0) {
                possuiConteudo = true;
                break;
            }
        }

        if (possuiConteudo) {
            alert(`O caderno "${subtopic.name}" possui textos ou imagens vinculados. Nenhum dado foi excluído. Remova ou mova esses conteúdos primeiro.`);
            return;
        }

        const avisoDocumentoVazio = documentos.length
            ? ` O caderno possui ${documentos.length} documento(s) vazio(s), que serão removidos junto com ele.`
            : "";

        if (!confirm(`Deseja excluir o caderno "${subtopic.name}"?${avisoDocumentoVazio} Esta ação não poderá ser desfeita.`)) return;

        await requisicao("delete-subtopic", { notebook_owner: notebookOwner, id: subtopic.id });

        if (selectedSubtopic?.id === subtopic.id) {
            selectedSubtopic = null;
            currentNotebookDocument = null;
            notebookEditorArea.hidden = true;
        }
        await carregarSubtemas(selectedTopic.id);
        alert("Caderno excluído com sucesso!");
    } catch (erro) {
        console.error("Erro ao excluir caderno:", erro);
        alert("Não foi possível excluir o caderno: " + erro.message);
    }
}


/* =========================================
   SANITIZAÇÃO DO CONTEÚDO
========================================= */


function sanitizarCaderno(html) {
    return DOMPurify.sanitize(html, {
        ALLOWED_TAGS: [
            "div", "p", "br",
            "strong", "b", "em", "i", "u", "s",
            "h1", "h2", "h3",
            "ul", "ol", "li",
            "blockquote",
            "span", "font",
            "a", "img"
        ],

        ALLOWED_ATTR: [
            "href",
            "target",
            "rel",
            "style",
            "color",
            "size",
            "src",
            "alt",
            "title",
            "data-notebook-path"
        ],

        ALLOW_DATA_ATTR: false,
        ADD_ATTR: ["data-notebook-path", "class", "contenteditable"],
    });
}

/* =========================================
   ABRIR CADERNO
========================================= */

async function abrirCadernoSubtema(subtopic) {
    selectedSubtopic = subtopic;
    currentNotebookDocument = null;

    notebookSubtopics.hidden = true;
    notebookEditorArea.hidden = false;

    notebookSaveStatus.textContent = "Carregando caderno...";
    notebookDocumentTitle.textContent = subtopic.name;
    notebookDocumentContent.innerHTML = "";

    try {
        const lista = await requisicao("list-documents", {
            notebook_owner: notebookOwner,
            subtopic_id: subtopic.id
        });

        const documentos = lista.documents || [];

        if (documentos.length > 1) {
            throw new Error(
                "Este caderno possui documentos duplicados."
            );
        }

        if (documentos.length === 1) {
            const resultado = await requisicao("get-document", {
                notebook_owner: notebookOwner,
                id: documentos[0].id
            });

            currentNotebookDocument = resultado.document;

        } else {
            const criado = await requisicao("create-document", {
                notebook_owner: notebookOwner,
                subtopic_id: subtopic.id,
                title: subtopic.name
            });

            currentNotebookDocument = criado.document;
        }

        if (!currentNotebookDocument?.id) {
            throw new Error("Documento não encontrado.");
        }

        notebookDocumentTitle.textContent = subtopic.name;
        notebookDocumentContent.innerHTML = sanitizarCaderno(
            currentNotebookDocument.content_html || ""
        );

        await carregarImagensCaderno();

        notebookSaveStatus.textContent = "Caderno carregado";
    } catch (erro) {
        console.error("Erro ao abrir caderno:", erro);

        notebookSaveStatus.textContent = "Erro ao carregar";

        alert("Não foi possível abrir o caderno: " + erro.message);
    }
}


/* =========================================
   SALVAMENTO AUTOMÁTICO
========================================= */

function agendarSalvamentoCaderno() {
    if (!currentNotebookDocument) return;

    clearTimeout(notebookSaveTimer);

    const versaoDestaEdicao = ++notebookSaveVersion;

    notebookSaveStatus.textContent = "Alterações pendentes...";

    notebookSaveTimer = setTimeout(() => {
        salvarCaderno(versaoDestaEdicao);
    }, 800);
}


async function salvarCaderno(versao) {
    if (!currentNotebookDocument || !selectedSubtopic) return;

    const conteudo = prepararConteudoParaSalvar();

    notebookSaveStatus.textContent = "Salvando...";

    try {
        await requisicao("update-document", {
            notebook_owner: notebookOwner,
            id: currentNotebookDocument.id,
            title: selectedSubtopic.name,
            content_html: conteudo
        });

        if (versao === notebookSaveVersion) {
            notebookSaveStatus.textContent = "Salvo";
        }

    } catch (erro) {
        console.error("Erro ao salvar caderno:", erro);

        if (versao === notebookSaveVersion) {
            notebookSaveStatus.textContent = "Erro ao salvar";
        }
    }
}


/* =========================================
   EVENTOS DO EDITOR
========================================= */

// Detectar alterações no conteúdo
notebookDocumentContent.addEventListener(
    "input",
    agendarSalvamentoCaderno
);


// Formatação de texto

// Mantém a seleção do texto dentro do editor
// Formatação de texto

// Mantém a seleção do texto dentro do editor.
document.querySelectorAll("#notebook-toolbar [data-command]").forEach(button => {

    button.addEventListener("mousedown", event => {
        event.preventDefault();
    });

    button.addEventListener("click", () => {

        const comando = button.dataset.command;

        // Executa o comando sem retirar a seleção do editor.
        document.execCommand(comando, false, null);

        agendarSalvamentoCaderno();

    });

});

// Tamanho da fonte
notebookFontSize.addEventListener("change", () => {
    notebookDocumentContent.focus();

    document.execCommand(
        "fontSize",
        false,
        notebookFontSize.value
    );

    agendarSalvamentoCaderno();
});


// Cor do texto
notebookTextColor.addEventListener("input", () => {
    notebookDocumentContent.focus();

    document.execCommand(
        "foreColor",
        false,
        notebookTextColor.value
    );

    agendarSalvamentoCaderno();
});


/* =========================================
   LINKS SEM JANELA EXTRA
========================================= */

const notebookLinkUrl = document.getElementById("notebook-link-url");

let savedNotebookRange = null;


// Preservar a seleção de texto enquanto o usuário cola o link
document.addEventListener("selectionchange", () => {
    const selection = window.getSelection();

    if (!selection || selection.rangeCount === 0) return;

    const range = selection.getRangeAt(0);

    if (
        notebookDocumentContent.contains(range.commonAncestorContainer) &&
        !range.collapsed
    ) {
        savedNotebookRange = range.cloneRange();
    }
});


notebookAddLink.addEventListener("click", () => {
    const urlDigitada = notebookLinkUrl.value.trim();

    if (!urlDigitada) {
        notebookLinkUrl.focus();
        return;
    }

    let endereco;

    try {
        endereco = new URL(urlDigitada);

        if (!["http:", "https:"].includes(endereco.protocol)) {
            throw new Error("Endereço inválido");
        }

    } catch {
        alert("Digite um endereço válido começando com https:// ou http://");
        return;
    }

    if (!savedNotebookRange) {
        alert("Selecione primeiro uma palavra ou frase no caderno.");
        return;
    }

    const link = document.createElement("a");

    link.href = endereco.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    try {
        savedNotebookRange.surroundContents(link);

    } catch {
        const fragmento = savedNotebookRange.extractContents();

        link.appendChild(fragmento);

        savedNotebookRange.insertNode(link);
    }

    savedNotebookRange = null;
    notebookLinkUrl.value = "";

    window.getSelection().removeAllRanges();

    agendarSalvamentoCaderno();
});


/* VOLTAR AOS SUBTEMAS */

backSubtopicsBtn.addEventListener("click", async () => {
    clearTimeout(notebookSaveTimer);

    if (currentNotebookDocument) {
        await salvarCaderno(notebookSaveVersion);
    }

    notebookEditorArea.hidden = true;
    notebookSubtopics.hidden = false;

    currentNotebookDocument = null;
    selectedSubtopic = null;
    savedNotebookRange = null;
});


/* IMAGENS DOS CADERNOS */

// Guarda a posição do cursor antes de abrir o seletor de arquivos.
let savedNotebookImageRange = null;


// Prepara o HTML para ser salvo.
// A URL assinada não é permanente: guardamos somente o caminho.
function prepararConteudoParaSalvar() {
    const html = sanitizarCaderno(
        notebookDocumentContent.innerHTML
    );

    const temporario = document.createElement("div");
    temporario.innerHTML = html;

    temporario.querySelectorAll("img").forEach(imagem => {
        const caminho = imagem.getAttribute("data-notebook-path");

        // Não salva imagens sem caminho válido do nosso Storage.
        if (
            !caminho ||
            !caminho.startsWith(`${notebookOwner}/${selectedSubtopic.id}/`)
        ) {
            imagem.remove();
            return;
        }

        // A URL assinada não deve ficar armazenada no documento.
        imagem.removeAttribute("src");
    });

    return temporario.innerHTML;
}


// Recupera URLs assinadas quando o caderno é aberto.
async function carregarImagensCaderno() {
    const imagens = [
        ...notebookDocumentContent.querySelectorAll("img[data-notebook-path]")
    ];

    if (imagens.length === 0) return;

    const caminhos = [
        ...new Set(
            imagens.map(imagem =>
                imagem.getAttribute("data-notebook-path")
            )
        )
    ];

    const resultado = await requisicao("get-notebook-image-urls", {
        notebook_owner: notebookOwner,
        subtopic_id: selectedSubtopic.id,
        paths: caminhos
    });

    const urlsPorCaminho = new Map(
        resultado.images.map(imagem => [
            imagem.path,
            imagem.image_url
        ])
    );

    imagens.forEach(imagem => {
        const caminho = imagem.getAttribute("data-notebook-path");
        const url = urlsPorCaminho.get(caminho);

        if (url) {
            imagem.src = url;
        } else {
            imagem.alt = "Imagem indisponível";
        }
    });
}


// Faz o upload de uma imagem.
async function enviarImagemCaderno(arquivo) {
    if (!arquivo || !selectedSubtopic || !currentNotebookDocument) {
        return null;
    }

    const tiposPermitidos = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!tiposPermitidos.includes(arquivo.type)) {
        alert("Escolha uma imagem JPEG, PNG ou WebP.");
        return null;
    }

    if (arquivo.size > 4 * 1024 * 1024) {
        alert("A imagem deve ter no máximo 4 MB.");
        return null;
    }

    const imagem = await prepararImagem(arquivo);

    return await requisicao("upload-notebook-image", {
        notebook_owner: notebookOwner,
        subtopic_id: selectedSubtopic.id,
        image: imagem.image,
        image_type: imagem.image_type
    });
}

// Insere a imagem no ponto em que estava o cursor.
// Insere a imagem no ponto em que estava o cursor.
function inserirImagemNoEditor(resultado, nomeArquivo) {

    // Cria primeiro o contêiner.
    const wrapper = document.createElement("span");
    wrapper.className = "notebook-image-wrapper";

    // Cria a imagem.
    const imagem = document.createElement("img");

    imagem.src = resultado.image_url;
    imagem.alt = nomeArquivo;

    imagem.setAttribute("data-notebook-path", resultado.path);

    imagem.style.width = "100%";
    imagem.style.height = "auto";

    // Cria a alça de redimensionamento.
    const alca = document.createElement("span");

    alca.className = "notebook-image-resize";
    alca.contentEditable = "false";
    alca.title = "Arraste para redimensionar";

    wrapper.appendChild(imagem);
    wrapper.appendChild(alca);

    // Define a largura inicial.
    wrapper.style.width = "400px";

    // Coloca a imagem em um parágrafo próprio.
    const paragrafo = document.createElement("p");
    paragrafo.appendChild(wrapper);

    notebookDocumentContent.focus();

    // Insere na posição em que estava o cursor.
    if (savedNotebookImageRange) {

        const selecao = window.getSelection();

        selecao.removeAllRanges();
        selecao.addRange(savedNotebookImageRange);

        savedNotebookImageRange.deleteContents();
        savedNotebookImageRange.insertNode(paragrafo);

        savedNotebookImageRange = null;

    } else {

        notebookDocumentContent.appendChild(paragrafo);

    }

    // Cria um parágrafo vazio depois da imagem.
    const proximoParagrafo = document.createElement("p");
    proximoParagrafo.innerHTML = "<br>";

    paragrafo.after(proximoParagrafo);

    // Posiciona o cursor para continuar escrevendo.
    const range = document.createRange();

    range.selectNodeContents(proximoParagrafo);
    range.collapse(true);

    const selecao = window.getSelection();

    selecao.removeAllRanges();
    selecao.addRange(range);

    agendarSalvamentoCaderno();
}

// Preserva a posição do cursor antes de abrir o seletor.
notebookAddImageBtn.addEventListener("mousedown", event => {
    event.preventDefault();

    const selecao = window.getSelection();

    if (
        selecao &&
        selecao.rangeCount > 0 &&
        notebookDocumentContent.contains(
            selecao.getRangeAt(0).commonAncestorContainer
        )
    ) {
        savedNotebookImageRange = selecao.getRangeAt(0).cloneRange();
    }
});


// Abre o seletor de arquivos.
notebookAddImageBtn.addEventListener("click", () => {
    notebookImageInput.click();
});


// Processa a imagem escolhida.
notebookImageInput.addEventListener("change", async () => {
    const arquivo = notebookImageInput.files[0];

    if (!arquivo) return;

    try {
        notebookSaveStatus.textContent = "Enviando imagem...";

        const resultado = await enviarImagemCaderno(arquivo);

        if (!resultado?.success) {
            throw new Error("Não foi possível enviar a imagem.");
        }

        inserirImagemNoEditor(resultado, arquivo.name);

        notebookSaveStatus.textContent = "Imagem inserida. Salvando...";

    } catch (erro) {
        console.error("Erro ao enviar imagem:", erro);

        notebookSaveStatus.textContent = "Erro ao enviar imagem";

        alert("Não foi possível adicionar a imagem: " + erro.message);

    } finally {
        notebookImageInput.value = "";
    }
});

/* =========================================
   REDIMENSIONAMENTO DAS IMAGENS
========================================= */

let redimensionamentoImagem = null;

// Começa o redimensionamento ao pressionar a alça.
notebookDocumentContent.addEventListener("pointerdown", event => {

    const alca = event.target.closest(".notebook-image-resize");

    if (!alca) return;

    const wrapper = alca.closest(".notebook-image-wrapper");

    if (!wrapper) return;

    event.preventDefault();
    event.stopPropagation();

    redimensionamentoImagem = {
        wrapper: wrapper,
        larguraInicial: wrapper.getBoundingClientRect().width,
        posicaoInicial: event.clientX,
        pointerId: event.pointerId
    };

    alca.setPointerCapture(event.pointerId);
});

// Atualiza o tamanho enquanto o usuário arrasta.
notebookDocumentContent.addEventListener("pointermove", event => {

    if (!redimensionamentoImagem) return;

    if (event.pointerId !== redimensionamentoImagem.pointerId) return;

    const diferenca =
        event.clientX - redimensionamentoImagem.posicaoInicial;

    const larguraMaxima = Math.max(
        100,
        notebookDocumentContent.clientWidth - 30
    );

    const novaLargura = Math.max(
        80,
        Math.min(
            larguraMaxima,
            redimensionamentoImagem.larguraInicial + diferenca
        )
    );

    // Altera o contêiner, não a imagem diretamente.
    redimensionamentoImagem.wrapper.style.width =
        `${novaLargura}px`;

});

// Finaliza o redimensionamento.
function finalizarRedimensionamentoImagem(event) {

    if (!redimensionamentoImagem) return;

    if (
        event &&
        event.pointerId !== redimensionamentoImagem.pointerId
    ) return;

    redimensionamentoImagem = null;

    agendarSalvamentoCaderno();
}

notebookDocumentContent.addEventListener(
    "pointerup",
    finalizarRedimensionamentoImagem
);

notebookDocumentContent.addEventListener(
    "pointercancel",
    finalizarRedimensionamentoImagem
);