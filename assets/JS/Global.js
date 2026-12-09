// 1 - Link
const SUPABASE_URL = "https://fdivzthdfmhbnaayfgnp.supabase.co";
const SUPABASE_KEY = "sb_publishable_BKOunLgfTPX-2BAkZ4UMzw_trsAhcx8";
const FUNCTION_URL = `${SUPABASE_URL}/functions/v1/couple-access`;




let sessionToken = localStorage.getItem("couple_token");

// 2 - Server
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
        headers: headers,
        body: JSON.stringify({
            action: action,
            ...dados
        })
    });

    const resultado = await resposta.json();

    if (!resposta.ok) {
        throw new Error(resultado.error || "Erro na requisição");
    }

    return resultado;
}

// 3 - Login
async function fazerLogin() {
    const senha = prompt("Digite a senha do nosso cantinho:");

    if (senha === null) {
        return false;
    }

    try {
        const resultado = await requisicao("login", {
            password: senha
        });

        sessionToken = resultado.token;

        localStorage.setItem("couple_token", sessionToken);

        return true;

    } catch (erro) {
        alert("Não foi possível entrar. Verifique a senha.");
        return false;
    }
}

async function garantirLogin() {
    if (sessionToken) {
        return true;
    }

    return await fazerLogin();
}

async function iniciarAutenticacao() {
    const entrou = await garantirLogin();

    if (!entrou) {
        document.body.style.display = "none";
        return false;
    }

    document.body.style.display = "block";

    return true;
}