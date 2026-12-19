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


function configurarNavegacao() {
    const sidebar = document.getElementById("viver-sidebar");
    const toggle = document.getElementById("mobile-menu-toggle");
    const backdrop = document.getElementById("mobile-sidebar-backdrop");
    const navButtons = document.querySelectorAll("[data-section]");
    const shortcuts = document.querySelectorAll("[data-go-section]");

    function fecharMenuMobile() {
        sidebar?.classList.remove("open");
        backdrop?.classList.remove("active");        toggle?.setAttribute("aria-expanded", "false");
        toggle?.setAttribute("aria-label", "Abrir navegação");
    }

    function abrirMenuMobile() {
        sidebar?.classList.add("open");
        backdrop?.classList.add("active");        toggle?.setAttribute("aria-expanded", "true");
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

    toggle?.addEventListener("click", () => {
    const aberto = sidebar?.classList.contains("open");        if (aberto) fecharMenuMobile();
        else abrirMenuMobile();
    });

    backdrop?.addEventListener("click", fecharMenuMobile);

    document.addEventListener("keydown", (evento) => {
        if (evento.key === "Escape") fecharMenuMobile();
    });

    window.addEventListener("resize", () => {
        if (window.innerWidth > 767) fecharMenuMobile();
    });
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
    if (bibleCarregada || bibleCarregando) return;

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
        }

    } catch (error) {
        console.error("Erro ao carregar a Bíblia:", error);
        status.textContent = "Não foi possível carregar a biblioteca bíblica. Tente novamente.";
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
    const link = document.getElementById("podcast-episode-link");    const status = document.getElementById("podcast-status");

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
