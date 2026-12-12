async function iniciarPagina() {

    // Verifica a autenticação e recupera o tema
    const entrou = await iniciarAutenticacao();

    // Se não autenticou, interrompe a inicialização
    if (!entrou) return;

    // A página está autenticada e com o tema aplicado.
    console.log("Página iniciada com sucesso!");
}

iniciarPagina();


