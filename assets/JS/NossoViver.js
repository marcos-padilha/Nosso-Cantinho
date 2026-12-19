/* =========================================
   NOSSO VIVER EM DEUS
   Navegação da página e autenticação compartilhada.
========================================= */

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

async function iniciarPagina() {
    // Reutiliza a autenticação e o tema já definidos em Global.js.
    const entrou = await iniciarAutenticacao();

    if (!entrou) return;

    configurarNavegacao();
    console.log("Nosso Viver em Deus iniciado com sucesso.");
}

iniciarPagina();
