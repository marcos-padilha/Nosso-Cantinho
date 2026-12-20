/* =========================================
   NOSSO VIVER EM DEUS
   Navegação da página e autenticação compartilhada.
========================================= */

let podcastCarregado = false;
let podcastCarregando = false;
let episodiosPodcast = [];
let roletaConfigurada = false;
let bibleIndex = null;
let bibleCarregada = false;
let bibleCarregando = false;
let bibleLivroSelecionado = 0;
let bibleCapituloSelecionado = 0;
let bibleRequisicaoAtual = 0;
let cadernosEstudo = [];
let cadernosCarregando = false;
let cadernoCriando = false;
let elementoComFocoAnterior = null;
let cadernoAtual = null;
let estudosRequisicaoAtual = 0;
let referenciasEstudo = [];


function configurarNavegacao() {
    const sidebar = document.getElementById("viver-sidebar");
    const toggle = document.getElementById("mobile-menu-toggle");
    const backdrop = document.getElementById("mobile-sidebar-backdrop");
    const navButtons = document.querySelectorAll("[data-section]");
    const shortcuts = document.querySelectorAll("[data-go-section]");

    function fecharMenuMobile() {
        sidebar?.classList.remove("open");
        backdrop?.classList.remove("active");
        toggle?.setAttribute("aria-expanded", "false");
        toggle?.setAttribute("aria-label", "Abrir navegação");
    }

    function abrirMenuMobile() {
        sidebar?.classList.add("open");
        backdrop?.classList.add("active");
        toggle?.setAttribute("aria-expanded", "true");
        toggle?.setAttribute("aria-label", "Fechar navegação");
    }


function navegarPara(secao) {
    const destino = document.querySelector(
        `[data-section-panel="${secao}"]`
    );

    if (!destino) return;

    if (secao === "podcasts") {
        carregarEpisodioMaisRecente();
    }

    if (secao === "biblia") {
        carregarIndiceBiblia();
    }

    if (secao === "estudos") {
    carregarCadernos();
    }

    document.querySelectorAll("[data-section-panel]").forEach((painel) => {
        const ativo = painel === destino;
        painel.hidden = !ativo;
        painel.classList.toggle("active", ativo);
    });

    document.querySelectorAll(".section-link[data-section]").forEach((botao) => {
        const ativo = botao.dataset.section === secao;
        botao.classList.toggle("active", ativo);

        if (ativo) {
            botao.setAttribute("aria-current", "page");
        } else {
            botao.removeAttribute("aria-current");
        }
    });

    fecharMenuMobile();
    window.scrollTo({ top: 0, behavior: "smooth" });
}

    navButtons.forEach((botao) => {
        botao.addEventListener("click", () => {
            navegarPara(botao.dataset.section);
        });
    });

    shortcuts.forEach((botao) => {
        botao.addEventListener("click", () => {
            navegarPara(botao.dataset.goSection);
        });
    });

        // Retornar à lista de cadernos
    document.getElementById("study-back-to-notebooks")
    ?.addEventListener("click", voltarParaCadernos);


    // Abertura do formulário
    document.getElementById("study-create-notebook-button")
        ?.addEventListener("click", abrirModalCaderno);

    document.getElementById("study-create-first-notebook-button")
        ?.addEventListener("click", abrirModalCaderno);


    // Fechamento do formulário
    document.getElementById("study-notebook-cancel")
        ?.addEventListener("click", fecharModalCaderno);

    document.getElementById("study-notebook-modal-close")
        ?.addEventListener("click", fecharModalCaderno);


    // Envio do formulário
    document.getElementById("study-notebook-form")
        ?.addEventListener("submit", salvarCadernoEstudo);


    // Fechar ao clicar fora do conteúdo do modal
    document.getElementById("study-notebook-modal")
        ?.addEventListener("click", (evento) => {
            if (evento.target.id === "study-notebook-modal") {
                fecharModalCaderno();
            }
        });

    toggle?.addEventListener("click", () => {
    const aberto = sidebar?.classList.contains("open");
        if (aberto) fecharMenuMobile();
        else abrirMenuMobile();
    });

    backdrop?.addEventListener("click", fecharMenuMobile);


// Abertura do formulário de estudo
document.getElementById("study-create-note-button")
    ?.addEventListener("click", abrirModalEstudo);

document.getElementById("study-create-first-note-button")
    ?.addEventListener("click", abrirModalEstudo);

// Fechamento do formulário de estudo
document.getElementById("study-note-cancel")
    ?.addEventListener("click", fecharModalEstudo);

document.getElementById("study-note-modal-close")
    ?.addEventListener("click", fecharModalEstudo);

// Envio do formulário
document.getElementById("study-note-form")
    ?.addEventListener("submit", salvarEstudo);

// Fechar ao clicar fora do modal
document.getElementById("study-note-modal")
    ?.addEventListener("click", evento => {
        if (evento.target.id === "study-note-modal") {
            fecharModalEstudo();
        }
    });

    // Registra os listeners uma única vez e prepara a primeira referência.
    configurarReferenciasEstudo();

    document.addEventListener("keydown", (evento) => {
        if (evento.key === "Escape") fecharMenuMobile();
    });

    window.addEventListener("resize", () => {
        if (window.innerWidth > 767) fecharMenuMobile();
    });
}


async function carregarCadernos() {
    const status = document.getElementById("study-notebooks-status");
    const vazio = document.getElementById("study-notebooks-empty");
    const grid = document.getElementById("study-notebooks-grid");

    if (!status || !vazio || !grid) return;
    if (cadernosCarregando) return;

    voltarParaCadernos();

    cadernosCarregando = true;

    status.hidden = false;
    status.textContent = "Carregando nossos cadernos...";
    vazio.hidden = true;
    grid.replaceChildren();

    try {
        const resultado = await requisicao("study-list-notebooks");

        if (!resultado?.success || !Array.isArray(resultado.notebooks)) {
            throw new Error(
                resultado?.error || "Não foi possível carregar os cadernos."
            );
        }

        cadernosEstudo = resultado.notebooks;

        status.hidden = true;

        if (cadernosEstudo.length === 0) {
            vazio.hidden = false;
            return;
        }

        vazio.hidden = true;

        cadernosEstudo.forEach(caderno => {
            const card = document.createElement("article");
            card.className = "study-notebook-card";
            card.setAttribute("role", "button");
            card.setAttribute("tabindex", "0");
            card.setAttribute(
                "aria-label",
                `Abrir caderno ${caderno.title}`
            );

            const icone = document.createElement("span");
            icone.className = "study-notebook-card-icon";
            icone.setAttribute("aria-hidden", "true");
            icone.textContent = "▤";

            const titulo = document.createElement("h2");
            titulo.className = "study-notebook-card-title";
            titulo.textContent = caderno.title;

            const descricao = document.createElement("p");
            descricao.className = "study-notebook-card-description";
            descricao.textContent =
                caderno.description || "Um espaço para reunir nossos estudos.";

            const conteudo = document.createElement("div");
            conteudo.className = "study-notebook-card-content";
            conteudo.append(icone, titulo, descricao);

            card.appendChild(conteudo);

            card.addEventListener("click", () => {
                abrirCaderno(caderno.id);
            });

            card.addEventListener("keydown", evento => {
                if (evento.key === "Enter" || evento.key === " ") {
                    evento.preventDefault();
                    abrirCaderno(caderno.id);
                }
            });

            grid.appendChild(card);
        });

    } catch (error) {
        console.error("Erro ao carregar cadernos:", error);

        status.hidden = false;
        status.textContent =
            error.message || "Não foi possível carregar nossos cadernos.";

    } finally {
        cadernosCarregando = false;
    }
}


function voltarParaCadernos() {
    cadernoAtual = null;
    estudosRequisicaoAtual++;

    const cabecalho = document.querySelector("#section-estudos .studies-heading");
    const status = document.getElementById("study-notebooks-status");
    const vazio = document.getElementById("study-notebooks-empty");
    const grid = document.getElementById("study-notebooks-grid");
    const detalhe = document.getElementById("study-notebook-detail");

    if (cabecalho) cabecalho.hidden = false;
    if (status) status.hidden = true;
    if (vazio) vazio.hidden = true;
    if (grid) grid.hidden = false;
    if (detalhe) detalhe.hidden = true;
}


async function abrirCaderno(cadernoId) {
    const caderno = cadernosEstudo.find(
        item => item.id === cadernoId
    );

    if (!caderno) return;

    cadernoAtual = caderno;

    const cabecalho = document.querySelector("#section-estudos .studies-heading");
    const statusCadernos = document.getElementById("study-notebooks-status");
    const vazioCadernos = document.getElementById("study-notebooks-empty");
    const grid = document.getElementById("study-notebooks-grid");
    const detalhe = document.getElementById("study-notebook-detail");

    if (!detalhe) return;

    if (cabecalho) cabecalho.hidden = true;
    if (statusCadernos) statusCadernos.hidden = true;
    if (vazioCadernos) vazioCadernos.hidden = true;
    if (grid) grid.hidden = true;

    document.getElementById("study-detail-title").textContent =
        caderno.title;

    document.getElementById("study-detail-description").textContent =
        caderno.description || "Um espaço para reunir nossos estudos.";

    detalhe.hidden = false;

    await carregarEstudosCaderno(caderno.id);
}


async function carregarEstudosCaderno(cadernoId) {
    const status = document.getElementById("study-notes-status");
    const vazio = document.getElementById("study-notes-empty");
    const lista = document.getElementById("study-notes-list");

    if (!status || !vazio || !lista) return;

    const requisicaoId = ++estudosRequisicaoAtual;

    status.hidden = false;
    status.textContent = "Carregando nossos estudos...";

    vazio.hidden = true;
    lista.replaceChildren();

    try {
        const resultado = await requisicao("study-list-notebook-notes", {
            notebook_id: cadernoId
        });

        // Impede que uma resposta antiga sobrescreva outro caderno aberto.
        if (
            requisicaoId !== estudosRequisicaoAtual ||
            cadernoAtual?.id !== cadernoId
        ) {
            return;
        }

        if (!resultado?.success || !Array.isArray(resultado.notes)) {
            throw new Error(
                resultado?.error || "Não foi possível carregar os estudos."
            );
        }

        status.hidden = true;

        if (resultado.notes.length === 0) {
            vazio.hidden = false;
            return;
        }

        vazio.hidden = true;

        resultado.notes.forEach(associacao => {
            // O Supabase pode retornar a relação como objeto ou array.
            const estudo = Array.isArray(associacao.study_notes)
                ? associacao.study_notes[0]
                : associacao.study_notes;

            if (!estudo) return;

            const card = document.createElement("article");
            card.className = "study-note-card";

            const titulo = document.createElement("h3");
            titulo.className = "study-note-card-title";
            titulo.textContent = estudo.title || "Estudo sem título";

            const tipo = document.createElement("span");
            tipo.className = "study-note-card-type";
            tipo.textContent = estudo.study_type === "connection"
                ? "Conexão bíblica"
                : "Passagem bíblica";

            const data = document.createElement("p");
            data.className = "study-note-card-date";

            if (estudo.updated_at) {
                const dataAtualizacao = new Date(estudo.updated_at);

                data.textContent = Number.isNaN(dataAtualizacao.getTime())
                    ? ""
                    : `Última atualização: ${dataAtualizacao.toLocaleDateString("pt-BR")}`;
            }

            const conteudo = document.createElement("div");
            conteudo.className = "study-note-card-content";
            conteudo.append(titulo, tipo, data);

            card.appendChild(conteudo);
            lista.appendChild(card);
        });

        if (!lista.children.length) {
            vazio.hidden = false;
        }

    } catch (error) {
        if (
            requisicaoId !== estudosRequisicaoAtual ||
            cadernoAtual?.id !== cadernoId
        ) {
            return;
        }

        console.error("Erro ao carregar estudos:", error);

        status.hidden = false;
        status.textContent =
            error.message || "Não foi possível carregar os estudos.";
    }
}



function abrirModalCaderno() {
    const modal = document.getElementById("study-notebook-modal");
    const formulario = document.getElementById("study-notebook-form");
    const titulo = document.getElementById("study-notebook-title");
    const status = document.getElementById("study-notebook-form-status");

    if (!modal || !formulario || modal.open) return;

    elementoComFocoAnterior = document.activeElement;

    formulario.reset();

    if (status) {
        status.hidden = true;
        status.textContent = "";
    }

    modal.showModal();

    requestAnimationFrame(() => {
        titulo?.focus();
    });
}


function fecharModalCaderno() {
    const modal = document.getElementById("study-notebook-modal");

    if (!modal?.open || cadernoCriando) return;

    modal.close();

    elementoComFocoAnterior?.focus();
    elementoComFocoAnterior = null;
}


async function salvarCadernoEstudo(evento) {
    evento.preventDefault();

    if (cadernoCriando) return;

    const formulario = document.getElementById("study-notebook-form");
    const campoTitulo = document.getElementById("study-notebook-title");
    const campoDescricao = document.getElementById("study-notebook-description");
    const status = document.getElementById("study-notebook-form-status");
    const botaoSalvar = document.getElementById("study-notebook-submit");
    const botaoCancelar = document.getElementById("study-notebook-cancel");
    const botaoFechar = document.getElementById("study-notebook-modal-close");

    if (!formulario || !campoTitulo || !status || !botaoSalvar) return;

    const titulo = campoTitulo.value.trim();
    const descricao = campoDescricao?.value.trim() || "";

    status.hidden = true;
    status.textContent = "";

    if (!titulo) {
        status.textContent = "Informe o nome do caderno.";
        status.hidden = false;
        campoTitulo.focus();
        return;
    }

    cadernoCriando = true;

    botaoSalvar.disabled = true;

    if (botaoCancelar) botaoCancelar.disabled = true;
    if (botaoFechar) botaoFechar.disabled = true;

    botaoSalvar.textContent = "Criando...";

    try {
        const resultado = await requisicao("study-create-notebook", {
            title: titulo,
            description: descricao
        });

        if (!resultado?.success) {
            throw new Error(
                resultado?.error || "Não foi possível criar o caderno."
            );
        }

        const modal = document.getElementById("study-notebook-modal");

        modal?.close();

        formulario.reset();

        elementoComFocoAnterior?.focus();
        elementoComFocoAnterior = null;

        await carregarCadernos();

    } catch (error) {
        console.error("Erro ao criar caderno:", error);

        status.textContent =
            error.message || "Não foi possível criar o caderno.";

        status.hidden = false;

    } finally {
        cadernoCriando = false;

        botaoSalvar.disabled = false;
        botaoSalvar.textContent = "Criar caderno";

        if (botaoCancelar) botaoCancelar.disabled = false;
        if (botaoFechar) botaoFechar.disabled = false;
    }
}

async function abrirModalEstudo() {
    const modal = document.getElementById("study-note-modal");
    const formulario = document.getElementById("study-note-form");
    const status = document.getElementById("study-note-form-status");

    if (!modal || !formulario || !status || modal.open) return;

    elementoComFocoAnterior = document.activeElement;

    formulario.reset();

    document.querySelectorAll(".study-rich-editor").forEach(editor => {
        editor.innerHTML = "";
    });

    status.hidden = false;
    status.textContent = "Preparando as referências bíblicas...";

    const tipoPassagem = document.querySelector(
        'input[name="study_type"][value="passage"]'
    );

    if (tipoPassagem) tipoPassagem.checked = true;

    referenciasEstudo = [criarReferenciaVazia()];
    renderizarSelecaoCadernosEstudo();

    // Abre o modal imediatamente e carrega o índice sob demanda.
    modal.showModal();

    const indiceDisponivel = await carregarIndiceBiblia();

    if (!indiceDisponivel || !bibleIndex?.books?.length) {
        status.hidden = false;
        status.textContent =
            "Não foi possível carregar as referências bíblicas. Feche este formulário e tente novamente.";
        return;
    }

    renderizarReferenciasEstudo();

    status.hidden = true;
    status.textContent = "";

    requestAnimationFrame(() => {
        document.getElementById("study-note-title")?.focus();
    });
}


function fecharModalEstudo() {
    const modal = document.getElementById("study-note-modal");
    const botaoSalvar = document.getElementById("study-note-submit");

    if (!modal?.open || botaoSalvar?.disabled) return;

    modal.close();

    elementoComFocoAnterior?.focus();
    elementoComFocoAnterior = null;
}


function renderizarSelecaoCadernosEstudo() {
    const container = document.getElementById("study-note-notebooks");

    if (!container) return;

    container.replaceChildren();

    if (!cadernosEstudo.length) {
        const aviso = document.createElement("p");
        aviso.textContent = "Crie um caderno antes de registrar um estudo.";
        container.appendChild(aviso);
        return;
    }

    cadernosEstudo.forEach(caderno => {
        const label = document.createElement("label");
        label.className = "study-notebook-checkbox";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.name = "notebook_ids";
        checkbox.value = caderno.id;

        // O estudo começa associado ao caderno que está aberto.
        checkbox.checked = cadernoAtual?.id === caderno.id;

        const texto = document.createElement("span");
        texto.textContent = caderno.title;

        label.append(checkbox, texto);
        container.appendChild(label);
    });
}


function limparHtmlEstudo(html) {
    const permitido = new Set([
        "P", "BR", "STRONG", "B", "EM", "I",
        "U", "S", "UL", "OL", "LI",
        "BLOCKQUOTE", "H2", "H3", "A"
    ]);

    const documento = new DOMParser().parseFromString(
        html || "",
        "text/html"
    );

    function limparElemento(elemento) {
        [...elemento.children].forEach(filho => {
            limparElemento(filho);

            if (!permitido.has(filho.tagName)) {
                filho.replaceWith(...filho.childNodes);
                return;
            }

            [...filho.attributes].forEach(atributo => {
                if (
                    filho.tagName !== "A" ||
                    !["href", "target"].includes(atributo.name)
                ) {
                    filho.removeAttribute(atributo.name);
                }
            });

            if (filho.tagName === "A") {
                const href = filho.getAttribute("href") || "";

                if (!/^https?:\/\//i.test(href)) {
                    filho.removeAttribute("href");
                }

                filho.setAttribute("rel", "noopener noreferrer");
                filho.setAttribute("target", "_blank");
            }
        });
    }

    limparElemento(documento.body);

    return documento.body.innerHTML;
}


async function salvarEstudo(evento) {
    evento.preventDefault();

    const formulario = document.getElementById("study-note-form");
    const status = document.getElementById("study-note-form-status");
    const botaoSalvar = document.getElementById("study-note-submit");

    if (!formulario || !status || !botaoSalvar || botaoSalvar.disabled) {
        return;
    }

    const titulo = document.getElementById("study-note-title").value.trim();

    const tipo = document.querySelector(
        'input[name="study_type"]:checked'
    )?.value;

    const notebookIds = [
        ...document.querySelectorAll(
            'input[name="notebook_ids"]:checked'
        )
    ].map(input => input.value);

    const livros = obterLivrosParaEstudo();

    const referencias = referenciasEstudo.map(referencia => {
        const livro = livros.find(item => item.id === referencia.book);

        return {
            book: livro?.title || "",
            chapter: Number(referencia.chapter),
            start_verse: Number(referencia.start_verse),
            end_verse: Number(referencia.end_verse)
        };
    });

    status.hidden = true;
    status.textContent = "";

    if (!notebookIds.length) {
        status.textContent = "Selecione pelo menos um caderno.";
        status.hidden = false;
        return;
    }

    if (!referencias.length || referencias.some(ref =>
        !ref.book ||
        !Number.isInteger(ref.chapter) ||
        !Number.isInteger(ref.start_verse) ||
        !Number.isInteger(ref.end_verse) ||
        ref.chapter < 1 ||
        ref.start_verse < 1 ||
        ref.end_verse < ref.start_verse
    )) {
        status.textContent = "Confira as referências bíblicas informadas.";
        status.hidden = false;
        return;
    }

    if (tipo === "passage" && referencias.length !== 1) {
        status.textContent = "Uma passagem deve ter apenas uma referência.";
        status.hidden = false;
        return;
    }

    if (
        tipo === "connection" &&
        referencias.reduce(
            (total, ref) => total + ref.end_verse - ref.start_verse + 1,
            0
        ) < 2
    ) {
        status.textContent =
            "Uma conexão bíblica precisa incluir pelo menos dois versículos.";
        status.hidden = false;
        return;
    }

    const conteudo = {
        title: titulo,
        study_type: tipo,
        notebook_ids: notebookIds,
        references: referencias,
        understandings_html: limparHtmlEstudo(
            document.getElementById("study-understandings").innerHTML
        ),
        about_god_html: limparHtmlEstudo(
            document.getElementById("study-about-god").innerHTML
        ),
        about_us_html: limparHtmlEstudo(
            document.getElementById("study-about-us").innerHTML
        ),
        applications_html: limparHtmlEstudo(
            document.getElementById("study-applications").innerHTML
        ),
        questions_html: limparHtmlEstudo(
            document.getElementById("study-questions").innerHTML
        ),
        free_notes_html: limparHtmlEstudo(
            document.getElementById("study-free-notes").innerHTML
        )
    };

    botaoSalvar.disabled = true;
    botaoSalvar.textContent = "Salvando...";

    try {
        const resultado = await requisicao(
            "study-create-note",
            conteudo
        );

        if (!resultado?.success) {
            throw new Error(
                resultado?.error || "Não foi possível salvar o estudo."
            );
        }

        document.getElementById("study-note-modal")?.close();

        formulario.reset();

        document.querySelectorAll(".study-rich-editor").forEach(editor => {
            editor.innerHTML = "";
        });

        referenciasEstudo = [criarReferenciaVazia()];

        elementoComFocoAnterior?.focus();
        elementoComFocoAnterior = null;

        if (cadernoAtual?.id && notebookIds.includes(cadernoAtual.id)) {
            await carregarEstudosCaderno(cadernoAtual.id);
        }

    } catch (error) {
        console.error("Erro ao salvar estudo:", error);

        status.textContent =
            error.message || "Não foi possível salvar o estudo.";

        status.hidden = false;

    } finally {
        botaoSalvar.disabled = false;
        botaoSalvar.textContent = "Salvar estudo";
    }
}


function carregarEstiloYouVersion() {
    const existente = document.querySelector(
        'link[data-yv-bible-stylesheet="true"]'
    );

    if (existente) return;

    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://cdn.youversion.com/platform/1/bible.css";
    link.dataset.yvBibleStylesheet = "true";

    document.head.appendChild(link);
}


async function carregarIndiceBiblia() {
    if (bibleCarregada) return true;

    // Se outra área já iniciou o carregamento, aguarda sua conclusão.
    if (bibleCarregando) {
        while (bibleCarregando) {
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        return bibleCarregada;
    }

    const status = document.getElementById("bible-status");
    const livroSelect = document.getElementById("bible-book-select");
    const capituloSelect = document.getElementById("bible-chapter-select");

    bibleCarregando = true;
    status.hidden = false;
    status.textContent = "Carregando os livros da Bíblia...";

    try {
        const resultado = await requisicao("get-bible-index");

        if (!resultado?.success || !Array.isArray(resultado.index?.books)) {
            throw new Error("Não foi possível carregar os livros bíblicos.");
        }

        bibleIndex = resultado.index;

        livroSelect.innerHTML = "";
        capituloSelect.innerHTML = "";

        const grupos = {
            old_testament: "Antigo Testamento",
            new_testament: "Novo Testamento",
            deuterocanon: "Deuterocanônicos"
        };

        const livrosPorCanon = {};

        bibleIndex.books.forEach(livro => {
            const canon = livro.canon || "other";

            if (!livrosPorCanon[canon]) {
                livrosPorCanon[canon] = [];
            }

            livrosPorCanon[canon].push(livro);
        });

        Object.entries(livrosPorCanon).forEach(([canon, livros]) => {
            const grupo = document.createElement("optgroup");
            grupo.label = grupos[canon] || "Outros livros";

            livros.forEach(livro => {
                const opcao = document.createElement("option");
                opcao.value = livro.id;
                opcao.textContent = livro.title;
                grupo.appendChild(opcao);
            });

            livroSelect.appendChild(grupo);
        });

        livroSelect.disabled = false;

        livroSelect.addEventListener("change", () => {
            selecionarLivro(livroSelect.value);
        });

        capituloSelect.addEventListener("change", () => {
            carregarCapituloBiblia(capituloSelect.value);
        });

        document.getElementById("bible-previous-button")
            .addEventListener("click", () => navegarCapituloBiblia(-1));

        document.getElementById("bible-next-button")
            .addEventListener("click", () => navegarCapituloBiblia(1));

        bibleCarregada = true;

        if (bibleIndex.books.length > 0) {
            selecionarLivro(bibleIndex.books[0].id);
        } else {
            status.textContent = "Nenhum livro foi encontrado.";
            bibleCarregada = false;
        }

        return bibleCarregada;

    } catch (error) {
        console.error("Erro ao carregar a Bíblia:", error);
        if (status) {
            status.hidden = false;
            status.textContent = "Não foi possível carregar a biblioteca bíblica. Tente novamente.";
        }
        bibleCarregada = false;
        return false;
    } finally {
        bibleCarregando = false;
    }
}


function selecionarLivro(livroId) {
    const livroSelect = document.getElementById("bible-book-select");
    const capituloSelect = document.getElementById("bible-chapter-select");
    const status = document.getElementById("bible-status");

    const indiceLivro = bibleIndex.books.findIndex(
        livro => livro.id === livroId
    );

    if (indiceLivro < 0) return;

    bibleLivroSelecionado = indiceLivro;
    bibleCapituloSelecionado = 0;

    const livro = bibleIndex.books[indiceLivro];

    livroSelect.value = livro.id;
    capituloSelect.innerHTML = "";

    (livro.chapters || []).forEach(capitulo => {
        const opcao = document.createElement("option");
        opcao.value = capitulo.passage_id;
        opcao.textContent = capitulo.title;
        capituloSelect.appendChild(opcao);
    });

    capituloSelect.disabled = !livro.chapters?.length;

    if (!livro.chapters?.length) {
        status.hidden = false;
        status.textContent = "Não há capítulos disponíveis para este livro.";
        document.getElementById("bible-reading").hidden = true;
        atualizarNavegacaoBiblia();
        return;
    }

    carregarCapituloBiblia(livro.chapters[0].passage_id);
}



async function carregarCapituloBiblia(passageId) {
    const status = document.getElementById("bible-status");
    const leitura = document.getElementById("bible-reading");
    const titulo = document.getElementById("bible-passage-title");
    const conteudo = document.getElementById("bible-passage-content");
    const atribuicao = document.getElementById("bible-attribution");

    const livro = bibleIndex.books[bibleLivroSelecionado];

    if (!livro) return;

    const indiceCapitulo = livro.chapters.findIndex(
        capitulo => capitulo.passage_id === passageId
    );

    if (indiceCapitulo < 0) return;

    bibleCapituloSelecionado = indiceCapitulo;

    const requisicaoId = ++bibleRequisicaoAtual;

    status.hidden = false;
    status.textContent = "Preparando o capítulo...";
    leitura.hidden = true;

    atualizarNavegacaoBiblia();

    try {
        const resultado = await requisicao("get-bible-passage", {
            passageId
        });

        if (requisicaoId !== bibleRequisicaoAtual) return;

        if (
            !resultado?.success ||
            !resultado.passage?.content ||
            !resultado.attribution
        ) {
            throw new Error("Não foi possível carregar o capítulo.");
        }

        carregarEstiloYouVersion();

        titulo.textContent =
            resultado.passage.reference ||
            `${livro.title} ${livro.chapters[indiceCapitulo].title}`;

        // O HTML é fornecido pela API oficial da YouVersion.
        conteudo.setAttribute("data-yv-sdk", "");
        conteudo.setAttribute("data-slot", "yv-bible-renderer");
        conteudo.innerHTML = resultado.passage.content;

        atribuicao.textContent = resultado.attribution;

        status.hidden = true;
        leitura.hidden = false;

        document.getElementById("bible-chapter-select").value = passageId;

        atualizarNavegacaoBiblia();

    } catch (error) {
        if (requisicaoId !== bibleRequisicaoAtual) return;

        console.error("Erro ao carregar capítulo:", error);

        status.hidden = false;
        status.textContent =
            "Não foi possível carregar este capítulo. Tente selecioná-lo novamente.";

        leitura.hidden = true;
    }
}


function navegarCapituloBiblia(direcao) {
    if (!bibleIndex?.books?.length) return;

    let novoLivro = bibleLivroSelecionado;
    let novoCapitulo = bibleCapituloSelecionado + direcao;

    const livroAtual = bibleIndex.books[novoLivro];

    if (novoCapitulo < 0) {
        novoLivro--;

        if (novoLivro < 0) return;

        const livroAnterior = bibleIndex.books[novoLivro];
        novoCapitulo = (livroAnterior.chapters || []).length - 1;

    } else if (novoCapitulo >= livroAtual.chapters.length) {
        novoLivro++;

        if (novoLivro >= bibleIndex.books.length) return;

        novoCapitulo = 0;
    }

    const livroDestino = bibleIndex.books[novoLivro];
    const capituloDestino = livroDestino.chapters?.[novoCapitulo];

    if (!capituloDestino) return;

    if (novoLivro !== bibleLivroSelecionado) {
        selecionarLivro(livroDestino.id);
    }

    const capituloSelect = document.getElementById("bible-chapter-select");

    capituloSelect.value = capituloDestino.passage_id;

    carregarCapituloBiblia(capituloDestino.passage_id);
}


function atualizarNavegacaoBiblia() {
    const anterior = document.getElementById("bible-previous-button");
    const proximo = document.getElementById("bible-next-button");

    if (!bibleIndex?.books?.length) {
        anterior.disabled = true;
        proximo.disabled = true;
        return;
    }

    const livro = bibleIndex.books[bibleLivroSelecionado];

    anterior.disabled =
        bibleLivroSelecionado === 0 &&
        bibleCapituloSelecionado === 0;

    proximo.disabled =
        bibleLivroSelecionado === bibleIndex.books.length - 1 &&
        bibleCapituloSelecionado === livro.chapters.length - 1;
}


function obterLivrosParaEstudo() {
    return bibleIndex?.books || [];
}


function criarReferenciaVazia() {
    return {
        book: "",
        chapter: 1,
        start_verse: 1,
        end_verse: 1
    };
}


function renderizarReferenciasEstudo() {
    const lista = document.getElementById("study-reference-list");
    const botaoAdicionar = document.getElementById("study-add-reference");

    if (!lista) return;

    const tipo = document.querySelector(
        'input[name="study_type"]:checked'
    )?.value || "passage";

    lista.replaceChildren();

    referenciasEstudo.forEach((referencia, indice) => {
        const bloco = document.createElement("div");
        bloco.className = "study-reference-card";

        const cabecalho = document.createElement("div");
        cabecalho.className = "study-reference-card-header";

        const titulo = document.createElement("strong");
        titulo.textContent = `Referência ${indice + 1}`;

        cabecalho.appendChild(titulo);

        if (tipo === "connection" && referenciasEstudo.length > 1) {
            const remover = document.createElement("button");
            remover.type = "button";
            remover.className = "study-reference-remove";
            remover.textContent = "Remover";

            remover.addEventListener("click", () => {
                referenciasEstudo.splice(indice, 1);
                renderizarReferenciasEstudo();
            });

            cabecalho.appendChild(remover);
        }

        const campos = document.createElement("div");
        campos.className = "study-reference-fields";

        // LIVRO
        const campoLivro = document.createElement("div");
        campoLivro.className = "study-reference-field";

        const labelLivro = document.createElement("label");
        labelLivro.textContent = "Livro";

        const selectLivro = document.createElement("select");
        selectLivro.className = "study-reference-book";

        const opcaoInicial = document.createElement("option");
        opcaoInicial.value = "";
        opcaoInicial.textContent = "Selecione um livro";
        selectLivro.appendChild(opcaoInicial);

        obterLivrosParaEstudo().forEach(livro => {
            const opcao = document.createElement("option");
            opcao.value = livro.id;
            opcao.textContent = livro.title;
            selectLivro.appendChild(opcao);
        });

        selectLivro.value = referencia.book;

        selectLivro.addEventListener("change", () => {
            referencia.book = selectLivro.value;
            referencia.chapter = 1;
            referencia.start_verse = 1;
            referencia.end_verse = 1;
            renderizarReferenciasEstudo();
        });

        labelLivro.appendChild(selectLivro);
        campoLivro.appendChild(labelLivro);

        // CAPÍTULO
        const campoCapitulo = document.createElement("div");
        campoCapitulo.className = "study-reference-field";

        const labelCapitulo = document.createElement("label");
        labelCapitulo.textContent = "Capítulo";

        const selectCapitulo = document.createElement("select");
        selectCapitulo.className = "study-reference-chapter";

        const livroSelecionado = obterLivrosParaEstudo().find(
            livro => livro.id === referencia.book
        );

        (livroSelecionado?.chapters || []).forEach((capitulo, index) => {
            const opcao = document.createElement("option");
            opcao.value = String(index + 1);
            opcao.textContent = capitulo.title;
            selectCapitulo.appendChild(opcao);
        });

        selectCapitulo.disabled = !livroSelecionado;

        if (livroSelecionado) {
            selectCapitulo.value = String(referencia.chapter);
        }

        selectCapitulo.addEventListener("change", () => {
            referencia.chapter = Number(selectCapitulo.value);
            referencia.start_verse = 1;
            referencia.end_verse = 1;
        });

        labelCapitulo.appendChild(selectCapitulo);
        campoCapitulo.appendChild(labelCapitulo);

        // VERSÍCULO INICIAL
        const campoInicial = document.createElement("div");
        campoInicial.className = "study-reference-field";

        const labelInicial = document.createElement("label");
        labelInicial.textContent = "Versículo inicial";

        const inputInicial = document.createElement("input");
        inputInicial.type = "number";
        inputInicial.min = "1";
        inputInicial.step = "1";
        inputInicial.value = referencia.start_verse;

        inputInicial.addEventListener("change", () => {
            const valor = Math.max(1, Number(inputInicial.value) || 1);

            referencia.start_verse = valor;

            if (referencia.end_verse < valor) {
                referencia.end_verse = valor;
            }

            renderizarReferenciasEstudo();
        });

        labelInicial.appendChild(inputInicial);
        campoInicial.appendChild(labelInicial);

        // VERSÍCULO FINAL
        const campoFinal = document.createElement("div");
        campoFinal.className = "study-reference-field";

        const labelFinal = document.createElement("label");
        labelFinal.textContent = "Versículo final";

        const inputFinal = document.createElement("input");
        inputFinal.type = "number";
        inputFinal.min = String(referencia.start_verse);
        inputFinal.step = "1";
        inputFinal.value = referencia.end_verse;

        inputFinal.addEventListener("change", () => {
            const valor = Math.max(
                referencia.start_verse,
                Number(inputFinal.value) || referencia.start_verse
            );

            referencia.end_verse = valor;
            renderizarReferenciasEstudo();
        });

        labelFinal.appendChild(inputFinal);
        campoFinal.appendChild(labelFinal);

        campos.append(
            campoLivro,
            campoCapitulo,
            campoInicial,
            campoFinal
        );

        bloco.append(cabecalho, campos);
        lista.appendChild(bloco);
    });

    if (botaoAdicionar) {
        botaoAdicionar.hidden = tipo !== "connection";
    }
}


function configurarReferenciasEstudo() {
    const tipoEstudo = document.querySelectorAll(
        'input[name="study_type"]'
    );

    const botaoAdicionar = document.getElementById(
        "study-add-reference"
    );

    
    tipoEstudo.forEach(radio => {
        radio.addEventListener("change", () => {
            const tipo = document.querySelector(
                'input[name="study_type"]:checked'
            )?.value;

            if (tipo === "passage") {
                referenciasEstudo = [referenciasEstudo[0] || criarReferenciaVazia()];
            } else if (referenciasEstudo.length < 2) {
                referenciasEstudo.push(criarReferenciaVazia());
            }

            renderizarReferenciasEstudo();
        });
    });

    botaoAdicionar?.addEventListener("click", () => {
        referenciasEstudo.push(criarReferenciaVazia());
        renderizarReferenciasEstudo();
    });

    referenciasEstudo = [criarReferenciaVazia()];
    renderizarReferenciasEstudo();

}


async function iniciarPagina() {
    // Reutiliza a autenticação e o tema já definidos em Global.js.
    const entrou = await iniciarAutenticacao();

    if (!entrou) return;

    configurarNavegacao();
    console.log("Nosso Viver em Deus iniciado com sucesso.");
}

async function carregarEpisodioMaisRecente() {
    if (podcastCarregado || podcastCarregando) return;

    podcastCarregando = true;

    const titulo = document.getElementById("podcast-episode-title");
    const descricao = document.getElementById("podcast-episode-description");
    const data = document.getElementById("podcast-episode-date");
    const capa = document.getElementById("podcast-episode-cover");
    const player = document.getElementById("podcast-audio-player");
    const link = document.getElementById("podcast-episode-link");
    const status = document.getElementById("podcast-status");

    try {
        if (status) status.textContent = "Carregando episódio mais recente...";

        const resultado = await requisicao("get-latest-podcast-episode");

        if (!resultado?.success || !resultado.episode) {
            throw new Error(resultado?.error || "Não foi possível carregar o episódio.");
        }

        const episodio = resultado.episode;

        episodiosPodcast = Array.isArray(resultado.episodes)
        ? resultado.episodes
        : [episodio];

        configurarRoletaPodcast();

        const botaoRoleta = document.getElementById("podcast-roulette-button");

        if (botaoRoleta) {
            botaoRoleta.disabled = episodiosPodcast.length === 0;
        }

        if (titulo) titulo.textContent = episodio.title || "Episódio mais recente";

        if (descricao) {
            descricao.textContent = episodio.description || "Confira o episódio mais recente do Teologia da Reforma.";
        }

        if (data) {
            data.textContent = episodio.pub_date
                ? new Date(episodio.pub_date).toLocaleDateString("pt-BR")
                : "";
        }

        if (capa) {
            if (episodio.image_url) {
                capa.src = episodio.image_url;
                capa.hidden = false;
            } else {
                capa.removeAttribute("src");
                capa.hidden = true;
            }
        }

        if (player) {
            player.src = episodio.audio_url;
            player.load();
        }

        if (link && episodio.episode_url) {
            link.href = episodio.episode_url;
            link.hidden = false;
        }

        if (status) status.textContent = "";

        podcastCarregado = true;

    } catch (erro) {
        console.error("Erro ao carregar podcast:", erro);

        if (status) {
            status.textContent = "Não foi possível carregar o episódio. Tente novamente.";
        }

    } finally {
        podcastCarregando = false;
    }
}


function configurarRoletaPodcast() {
    if (roletaConfigurada) return;

    const botao = document.getElementById("podcast-roulette-button");

    if (!botao) return;

    botao.addEventListener("click", sortearEpisodioPodcast);

    roletaConfigurada = true;
}


let roletaEmAndamento = false;

function sortearEpisodioPodcast() {
    if (episodiosPodcast.length === 0 || roletaEmAndamento) return;

    const botao = document.getElementById("podcast-roulette-button");
    const resultado = document.getElementById("podcast-roulette-result");
    const placeholder = document.getElementById("podcast-roulette-placeholder");
    const player = document.getElementById("podcast-audio-player");

    if (!resultado || !botao) return;

    roletaEmAndamento = true;
    botao.disabled = true;
    botao.textContent = "Sorteando...";

    if (placeholder) {
        placeholder.hidden = true;
    }

    const titulo = document.createElement("h3");
    titulo.textContent = "Preparando o sorteio...";

    resultado.replaceChildren(titulo);

    const indiceSorteado = Math.floor(Math.random() * episodiosPodcast.length);
    const episodioEscolhido = episodiosPodcast[indiceSorteado];

    let contador = 0;
    const duracao = 2400;
    const intervalo = 100;

    const animacao = setInterval(() => {
        const episodioAleatorio =
            episodiosPodcast[Math.floor(Math.random() * episodiosPodcast.length)];

        titulo.textContent = episodioAleatorio.title;
        contador += intervalo;

        if (contador >= duracao) {
            clearInterval(animacao);



        const capa = document.createElement("img");
        capa.className = "podcast-roulette-cover";
        capa.alt = "Capa do episódio sorteado";

        if (episodioEscolhido.image_url) {
            capa.src = episodioEscolhido.image_url;
        } else {
            capa.hidden = true;
        }

        const data = document.createElement("p");
        data.textContent = episodioEscolhido.pub_date
            ? new Date(episodioEscolhido.pub_date).toLocaleDateString("pt-BR")
            : "";

        const descricao = document.createElement("p");
        descricao.textContent =
            episodioEscolhido.description || "Sem descrição disponível.";

        resultado.append(capa, data, descricao);

        if (episodioEscolhido.episode_url) {
            const link = document.createElement("a");

            link.href = episodioEscolhido.episode_url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.className = "podcast-roulette-link";
            link.textContent = "Abrir episódio";

            resultado.append(link);
        }


            if (player && episodioEscolhido.audio_url) {
                player.src = episodioEscolhido.audio_url;
                player.load();
            }

            botao.disabled = false;
            botao.textContent = "Sortear novamente";
            roletaEmAndamento = false;
        }
    }, intervalo);
}


iniciarPagina();
