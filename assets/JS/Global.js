
/* =========================================
   1 - CONEXÃO COM SUPABASE
========================================= */

const SUPABASE_URL = "https://fdivzthdfmhbnaayfgnp.supabase.co";
const SUPABASE_KEY = "sb_publishable_BKOunLgfTPX-2BAkZ4UMzw_trsAhcx8";

const FUNCTION_URL = `${SUPABASE_URL}/functions/v1/couple-access`;


/* =========================================
   2 - SESSÃO
========================================= */

let sessionToken = localStorage.getItem("couple_token");


/* =========================================
   3 - APLICAR TEMA
========================================= */

function aplicarTema(theme) {

    document.body.classList.remove(
        "tema-azul",
        "tema-rosa"
    );

    if (theme === "rosa") {
        document.body.classList.add("tema-rosa");

    } else if (theme === "azul") {
        document.body.classList.add("tema-azul");
    }
}


/* =========================================
   4 - LIMPAR SESSÃO
========================================= */

function limparSessao() {

    sessionToken = null;

    localStorage.removeItem("couple_token");

    document.body.classList.remove(
        "tema-azul",
        "tema-rosa"
    );
}


/* =========================================
   5 - REQUISIÇÕES AO SERVIDOR
========================================= */


async function requisicao(action, dados = {}) {
    const headers = {
        "Content-Type": "application/json",
        "apikey": SUPABASE_KEY
    };

    if (sessionToken) {
        headers["x-couple-token"] = sessionToken;
    }

    const resposta = await fetch(FUNCTION_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({
            action,
            ...dados
        })
    });

    const texto = await resposta.text();

    let resultado;

    try {
        resultado = JSON.parse(texto);
    } catch {
        resultado = { error: texto || "Resposta vazia do servidor" };
    }

    console.log("Diagnóstico da requisição:", {
        action,
        status: resposta.status,
        resposta: resultado
    });

    if (!resposta.ok) {
        const erro = new Error(
            resultado.error || `Erro HTTP ${resposta.status}`
        );

        erro.status = resposta.status;
        throw erro;
    }

    return resultado;
}


/* =========================================
   6 - LOGIN
========================================= */

async function fazerLogin() {

    const senha = prompt(
        "Digite a senha do nosso cantinho:"
    );

    if (senha === null) {
        return false;
    }

    try {

        const resultado = await requisicao("login", {
            password: senha
        });

        if (
            !resultado.token ||
            !["azul", "rosa"].includes(resultado.theme)
        ) {
            throw new Error("Resposta de login inválida");
        }

        sessionToken = resultado.token;

        localStorage.setItem(
            "couple_token",
            sessionToken
        );

        aplicarTema(resultado.theme);

        return true;

    } catch (erro) {

        console.error("Erro no login:", erro);

        alert(
            "Não foi possível entrar. Verifique a senha."
        );

        return false;
    }
}


/* =========================================
   7 - VALIDAR SESSÃO
========================================= */

async function garantirLogin() {

    if (!sessionToken) {
        return await fazerLogin();
    }

    try {

        const resultado = await requisicao("session");

        if (
            !["azul", "rosa"].includes(resultado.theme)
        ) {
            throw new Error("Tema de sessão inválido");
        }

        aplicarTema(resultado.theme);

        return true;

    } catch (erro) {

        console.warn(
            "Sessão inválida ou expirada:",
            erro
        );

        limparSessao();

        return await fazerLogin();
    }
}


/* =========================================
   8 - INICIAR AUTENTICAÇÃO
========================================= */

async function iniciarAutenticacao() {

    document.body.style.visibility = "hidden";

    const entrou = await garantirLogin();

    if (!entrou) {
        document.body.style.visibility = "hidden";
        return false;
    }

    document.body.style.visibility = "visible";

    return true;
}
