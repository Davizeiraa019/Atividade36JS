// ===== Configurações =====
const API = "https://pokeapi.co/api/v2";
const IMAGENS = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";
const POR_PAGINA = 24;

// A PokéAPI não informa data de lançamento por Pokémon.
// Por isso usamos a estreia (no Japão) do jogo de cada geração.
const ESTREIAS = {
  "generation-i": "27/02/1996 (Red e Green)",
  "generation-ii": "21/11/1999 (Gold e Silver)",
  "generation-iii": "21/11/2002 (Ruby e Sapphire)",
  "generation-iv": "28/09/2006 (Diamond e Pearl)",
  "generation-v": "18/09/2010 (Black e White)",
  "generation-vi": "12/10/2013 (X e Y)",
  "generation-vii": "18/11/2016 (Sun e Moon)",
  "generation-viii": "15/11/2019 (Sword e Shield)",
  "generation-ix": "18/11/2022 (Scarlet e Violet)"
};

// Tradução dos tipos e status
const TIPOS = { normal: "Normal", fire: "Fogo", water: "Água", grass: "Planta", electric: "Elétrico", ice: "Gelo",
  fighting: "Lutador", poison: "Venenoso", ground: "Terra", flying: "Voador", psychic: "Psíquico", bug: "Inseto",
  rock: "Pedra", ghost: "Fantasma", dragon: "Dragão", dark: "Sombrio", steel: "Aço", fairy: "Fada" };
const STATUS = { hp: "HP", attack: "Ataque", defense: "Defesa", "special-attack": "Ataque especial",
  "special-defense": "Defesa especial", speed: "Velocidade" };

// ===== Elementos da página =====
const $ = (id) => document.getElementById(id);
let todos = [];        // todos os Pokémon (nome e número)
let mostrados = 0;     // quantos já estão na lista
let ultimaBusca = 0;   // evita que uma resposta antiga substitua a nova

// Faz a requisição GET na API REST e devolve o JSON
async function buscarJSON(url) {
  const resposta = await fetch(url);
  if (!resposta.ok) throw new Error(resposta.status);
  return resposta.json();
}

const formatar = (texto) => texto.replaceAll("-", " ");

// "001" vira "1"; "Mr. Mime" vira "mr-mime"
function normalizar(termo) {
  const limpo = termo.trim().toLowerCase().replace("#", "");
  if (/^\d+$/.test(limpo)) return String(Number(limpo));
  return limpo.replace(/[.'’:]/g, "").replace("♀", "-f").replace("♂", "-m").replace(/\s+/g, "-");
}

// ===== Lista de Pokémon =====
async function carregarLista() {
  try {
    const dados = await buscarJSON(`${API}/pokemon-species?limit=2000`);
    todos = dados.results.map((p) => ({ nome: p.name, id: Number(p.url.split("/").at(-2)) }));
    mostrarMais();
    if ($("campoBusca").value) sugerir(); // caso já esteja digitando
  } catch {
    $("mensagem").textContent = "Não foi possível carregar a lista. Verifique a internet e recarregue a página.";
  }
}

function mostrarMais() {
  todos.slice(mostrados, mostrados + POR_PAGINA).forEach((p) => {
    const card = document.createElement("button");
    card.className = "card";
    card.innerHTML = `<img src="${IMAGENS}/${p.id}.png" alt="${p.nome}" loading="lazy">
      #${String(p.id).padStart(3, "0")} ${formatar(p.nome)}`;
    card.onclick = () => buscarPokemon(p.nome);
    $("lista").appendChild(card);
  });
  mostrados += POR_PAGINA;
  $("btnMais").hidden = mostrados >= todos.length;
}

// ===== Sugestões na barra de pesquisa =====
const MAXIMO_SUGESTOES = 8;

function esconderSugestoes() {
  $("sugestoes").hidden = true;
}

function sugerir() {
  const termo = normalizar($("campoBusca").value);
  $("sugestoes").innerHTML = "";
  if (!termo) return esconderSugestoes();

  let achados;
  if (/^\d+$/.test(termo)) {
    // Busca por número
    achados = todos.filter((p) => String(p.id).startsWith(termo));
  } else {
    // Primeiro os nomes que começam com o termo, depois os que apenas o contêm
    const comecam = todos.filter((p) => p.nome.startsWith(termo));
    const contem = todos.filter((p) => !p.nome.startsWith(termo) && p.nome.includes(termo));
    achados = [...comecam, ...contem];
  }

  achados.slice(0, MAXIMO_SUGESTOES).forEach((p) => {
    const item = document.createElement("li");
    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = `#${String(p.id).padStart(3, "0")} ${formatar(p.nome)}`;
    botao.onclick = () => {
      $("campoBusca").value = p.nome;
      esconderSugestoes();
      buscarPokemon(p.nome);
    };
    item.appendChild(botao);
    $("sugestoes").appendChild(item);
  });
  $("sugestoes").hidden = achados.length === 0;
}

// ===== Busca de um Pokémon =====
async function buscarPokemon(termo) {
  const busca = ++ultimaBusca;
  const chave = normalizar(termo);
  if (!chave) return;
  $("mensagem").textContent = "Procurando...";
  try {
    // 1º: dados da espécie (descrição, geração)
    const especie = await buscarJSON(`${API}/pokemon-species/${encodeURIComponent(chave)}`);
    // 2º: dados da forma padrão (imagem, som, habilidades)
    const padrao = especie.varieties.find((v) => v.is_default);
    const pokemon = await buscarJSON(padrao.pokemon.url);
    if (busca !== ultimaBusca) return;
    mostrarDetalhes(pokemon, especie);
    $("mensagem").textContent = "";
  } catch (erro) {
    if (busca !== ultimaBusca) return;
    $("detalhes").hidden = true;
    $("mensagem").textContent = erro.message === "404"
      ? "Pokémon não encontrado. Confira o nome ou o número."
      : "Erro ao acessar a PokéAPI. Tente novamente.";
  }
}

function mostrarDetalhes(pokemon, especie) {
  // Descrição: português se existir, senão inglês
  const textos = especie.flavor_text_entries;
  const texto = textos.find((t) => t.language.name.toLowerCase() === "pt-br")
             || textos.find((t) => t.language.name === "en");
  const descricao = texto ? texto.flavor_text.replace(/\s+/g, " ") : "Sem descrição disponível.";

  const imagem = pokemon.sprites.other["official-artwork"].front_default || pokemon.sprites.front_default;
  const som = pokemon.cries?.latest || pokemon.cries?.legacy;
  const tipos = pokemon.types.map((t) => TIPOS[t.type.name] || t.type.name);

  // Alguns Pokémon estrearam depois do primeiro jogo da geração
  let estreia = ESTREIAS[especie.generation.name] || "Não informada";
  if (pokemon.id === 808 || pokemon.id === 809) estreia = "16/11/2018 (Let's Go)";
  if (pokemon.id >= 899 && pokemon.id <= 905) estreia = "28/01/2022 (Legends: Arceus)";

  const habilidades = pokemon.abilities.slice(0, 3)
    .map((h) => `<li>${formatar(h.ability.name)}${h.is_hidden ? " (oculta)" : ""}</li>`).join("");
  const golpes = pokemon.moves.slice(0, 3)
    .map((g) => `<li>${formatar(g.move.name)}</li>`).join("");
  const status = pokemon.stats.map((s) => `<div class="status">
      <span>${STATUS[s.stat.name]}</span><progress value="${s.base_stat}" max="255"></progress><b>${s.base_stat}</b>
    </div>`).join("");

  $("detalhes").innerHTML = `
    <div class="tela">
      <img src="${imagem}" alt="${pokemon.name}">
      <h2>${formatar(especie.name)}</h2>
      <p>#${String(pokemon.id).padStart(3, "0")}</p>
      <button id="btnSom" ${som ? "" : "disabled"}>🔊 Ouvir som</button>
    </div>
    <div>
      ${tipos.map((t) => `<span class="tipo">${t}</span>`).join("")}
      <p>${formatar(especie.name)} é um Pokémon do tipo ${tipos.join(" e ")}.</p>
      <p><b>Descrição oficial:</b> <span lang="${texto?.language.name || "pt-BR"}">${descricao}</span></p>
      <p><b>Estreia:</b> ${estreia}</p>
      <p><b>Altura:</b> ${pokemon.height / 10} m | <b>Peso:</b> ${pokemon.weight / 10} kg</p>
      <b>Habilidades</b><ul>${habilidades}</ul>
      <b>3 golpes que pode aprender</b><ul>${golpes}</ul>
      ${status}
    </div>`;
  $("detalhes").hidden = false;

  if (som) {
    const audio = new Audio(som);
    audio.volume = 0.4;
    $("btnSom").onclick = () => {
      audio.currentTime = 0;
      audio.play().catch(() => { $("mensagem").textContent = "Este navegador não conseguiu tocar o som."; });
    };
  }
  $("detalhes").scrollIntoView({ behavior: "smooth" });
}

// ===== Eventos =====
$("formBusca").addEventListener("submit", (evento) => {
  evento.preventDefault();
  esconderSugestoes();
  buscarPokemon($("campoBusca").value);
});
$("campoBusca").addEventListener("input", sugerir);
// Fecha as sugestões com Esc ou ao clicar fora
document.addEventListener("keydown", (e) => { if (e.key === "Escape") esconderSugestoes(); });
document.addEventListener("click", (e) => { if (!e.target.closest("#formBusca")) esconderSugestoes(); });
$("btnMais").addEventListener("click", mostrarMais);

carregarLista();
