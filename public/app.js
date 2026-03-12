const generationSelect = document.getElementById("generationSelect");
const languageSelect = document.getElementById("languageSelect");
const pokemonList = document.getElementById("pokemonList");
const detailScreen = document.getElementById("detailScreen");
const searchInput = document.getElementById("searchInput");

let currentGenerationPokemons = [];
let currentLanguage = "pt-BR";
let currentPokemonData = null;
let shinyMode = false;

const TYPE_LABELS = {
  normal: "Normal",
  fire: "Fogo",
  water: "Água",
  electric: "Elétrico",
  grass: "Planta",
  ice: "Gelo",
  fighting: "Lutador",
  poison: "Veneno",
  ground: "Terra",
  flying: "Voador",
  psychic: "Psíquico",
  bug: "Inseto",
  rock: "Pedra",
  ghost: "Fantasma",
  dragon: "Dragão",
  dark: "Sombrio",
  steel: "Aço",
  fairy: "Fada",
};

async function fetchJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Erro na requisição");
  return response.json();
}

function capitalize(text = "") {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

function getTypeLabel(typeName) {
  return TYPE_LABELS[typeName] || capitalize(typeName);
}

function renderPokemonList(items) {
  pokemonList.innerHTML = "";

  if (!items.length) {
    pokemonList.innerHTML = `
      <li><button type="button">Nenhum Pokémon encontrado</button></li>
    `;
    return;
  }

  items.forEach((pokemon) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <button type="button" data-name="${pokemon.name}">
        <span class="pokemon-list-name">#${String(pokemon.id).padStart(3, "0")} ${capitalize(pokemon.name)}</span>
        <span>→</span>
      </button>
    `;
    pokemonList.appendChild(li);
  });

  pokemonList.querySelectorAll("button[data-name]").forEach((button) => {
    button.addEventListener("click", () => {
      shinyMode = false;
      loadPokemonDetails(button.dataset.name);
    });
  });
}

function renderLoading() {
  detailScreen.innerHTML = `
    <div class="empty-state">
      <p class="loading">Carregando dados do Pokémon...</p>
    </div>
  `;
}

function createStatsHTML(stats) {
  return stats
    .map((stat) => {
      const percent = Math.min(stat.value, 200) / 2;
      return `
        <div class="stat-line">
          <strong>${capitalize(stat.key)}</strong>
          <div class="bar"><span style="width:${percent}%"></span></div>
          <span>${stat.value}</span>
        </div>
      `;
    })
    .join("");
}

function createTypeBadges(types, extraClass = "") {
  if (!types?.length) return "<span>—</span>";

  return types
    .map((type) => {
      const typeKey = typeof type === "string" ? type : type.key;
      const typeName = typeof type === "string" ? getTypeLabel(type) : type.name;
      return `<span class="badge type-badge type-${typeKey} ${extraClass}">${typeName}</span>`;
    })
    .join("");
}

function setupTabs() {
  const tabButtons = detailScreen.querySelectorAll(".tab-btn");
  const panels = detailScreen.querySelectorAll(".tab-panel");

  tabButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const target = button.dataset.tab;

      tabButtons.forEach((btn) => btn.classList.remove("active"));
      panels.forEach((panel) => panel.classList.remove("active"));

      button.classList.add("active");
      detailScreen.querySelector(`.tab-panel[data-panel="${target}"]`)?.classList.add("active");
    });
  });
}

function setupInteractiveButtons() {
  const cryBtn = document.getElementById("playCryBtn");
  const shinyBtn = document.getElementById("toggleShinyBtn");

  cryBtn?.addEventListener("click", () => {
    if (!currentPokemonData?.cry) return;
    const audio = new Audio(currentPokemonData.cry);
    audio.play();
  });

  shinyBtn?.addEventListener("click", () => {
    shinyMode = !shinyMode;
    updateDisplayedImages();
    shinyBtn.textContent = shinyMode ? "Ver normal" : "Ver shiny";
  });

  detailScreen.querySelectorAll(".evo-item[data-name]").forEach((item) => {
    item.addEventListener("click", () => {
      const pokemonName = item.dataset.name;
      if (!pokemonName) return;
      shinyMode = false;
      loadPokemonDetails(pokemonName);
    });
  });
}

function updateDisplayedImages() {
  const staticImg = document.getElementById("pokemonStaticImage");
  const animatedImg = document.getElementById("pokemonAnimatedImage");

  if (!currentPokemonData || !staticImg || !animatedImg) return;

  staticImg.src = shinyMode
    ? (currentPokemonData.shinyImage || currentPokemonData.image)
    : currentPokemonData.image;

  animatedImg.src = shinyMode
    ? (currentPokemonData.animatedShinyImage || currentPokemonData.shinyImage || currentPokemonData.image)
    : (currentPokemonData.animatedImage || currentPokemonData.image);

  staticImg.alt = currentPokemonData.name;
  animatedImg.alt = currentPokemonData.name;
}

function renderPokemonDetails(data) {
  currentPokemonData = data;

  const typesHTML = createTypeBadges(data.types);

  const weaknessesHTML = createTypeBadges(data.weaknesses || [], "small-badge");
  const resistancesHTML = createTypeBadges(data.resistances || [], "small-badge");
  const immunitiesHTML = createTypeBadges(data.immunities || [], "small-badge");

  const abilitiesHTML = data.abilities.length
    ? data.abilities
        .map(
          (ability) => `
            <div class="ability-item">
              <strong>${ability.name}${ability.hidden ? " (Oculta)" : ""}</strong>
              <p>${ability.effect}</p>
            </div>
          `
        )
        .join("")
    : "<p>Sem habilidades.</p>";

  const movesHTML = data.moves.length
    ? data.moves
        .map((move) => `<div class="move-item">${capitalize(move)}</div>`)
        .join("")
    : "<p>Sem movimentos.</p>";

  const languagesHTML = data.languagesAvailable.length
    ? data.languagesAvailable
        .map(
          (lang) => `
            <div class="lang-item">
              <strong>${lang.code}</strong>
              <span>${lang.name}</span>
            </div>
          `
        )
        .join("")
    : "<p>Sem idiomas disponíveis.</p>";

  const evolutionHTML = data.evolutionChain.length
    ? data.evolutionChain
        .map(
          (evo) => `
            <div class="evo-item" data-name="${evo.originalName}">
              <img src="${evo.image || ""}" alt="${evo.name}">
              <strong>#${String(evo.id).padStart(3, "0")} ${evo.name}</strong>
              <p>${evo.originalName}</p>
            </div>
          `
        )
        .join("")
    : "<p>Sem cadeia evolutiva disponível.</p>";

  detailScreen.innerHTML = `
    <div class="detail-card">
      <div class="hero">
        <div class="hero-media">
          <div class="image-stage">
            <img class="pokemon-static" id="pokemonStaticImage" src="${data.image}" alt="${data.name}">
            <img class="pokemon-animated" id="pokemonAnimatedImage" src="${data.animatedImage || data.image}" alt="${data.name}">
          </div>

          <div class="hero-controls">
            ${data.cry ? `<button class="ui-btn" id="playCryBtn" type="button">Tocar som</button>` : ""}
            <button class="ui-btn" id="toggleShinyBtn" type="button">Ver shiny</button>
          </div>
        </div>

        <div class="hero-info">
          <h2>#${String(data.id).padStart(3, "0")} ${data.name}</h2>
          <p class="sub">${data.genus}</p>
          <div class="badges">${typesHTML}</div>
          <div class="flavor">${data.flavorText || "Sem descrição disponível."}</div>
        </div>
      </div>

      <div class="tabs">
        <button class="tab-btn active" data-tab="overview" type="button">Visão geral</button>
        <button class="tab-btn" data-tab="stats" type="button">Stats</button>
        <button class="tab-btn" data-tab="abilities" type="button">Habilidades</button>
        <button class="tab-btn" data-tab="moves" type="button">Movimentos</button>
        <button class="tab-btn" data-tab="evolution" type="button">Evolução</button>
        <button class="tab-btn" data-tab="languages" type="button">Idiomas</button>
      </div>

      <div class="tab-panel active" data-panel="overview">
        <div class="info-grid">
          <div class="info-card">
            <h3>Informações gerais</h3>
            <div class="info-row"><span>Nome original</span><strong>${formatValue(data.originalName)}</strong></div>
            <div class="info-row"><span>Altura</span><strong>${formatValue(data.height)}</strong></div>
            <div class="info-row"><span>Peso</span><strong>${formatValue(data.weight)}</strong></div>
            <div class="info-row"><span>Experiência base</span><strong>${formatValue(data.baseExperience)}</strong></div>
            <div class="info-row"><span>Ordem</span><strong>${formatValue(data.order)}</strong></div>
          </div>

          <div class="info-card">
            <h3>Espécie</h3>
            <div class="info-row"><span>Geração</span><strong>${formatValue(data.generation)}</strong></div>
            <div class="info-row"><span>Habitat</span><strong>${formatValue(data.habitat)}</strong></div>
            <div class="info-row"><span>Forma</span><strong>${formatValue(data.shape)}</strong></div>
            <div class="info-row"><span>Cor</span><strong>${formatValue(data.color)}</strong></div>
            <div class="info-row"><span>Capture rate</span><strong>${formatValue(data.captureRate)}</strong></div>
          </div>

          <div class="info-card">
            <h3>Combate</h3>
            <div class="type-group">
              <span class="type-title">Fraquezas</span>
              <div class="type-group-badges">${weaknessesHTML}</div>
            </div>
            <div class="type-group">
              <span class="type-title">Resistências</span>
              <div class="type-group-badges">${resistancesHTML}</div>
            </div>
            <div class="type-group">
              <span class="type-title">Imunidades</span>
              <div class="type-group-badges">${immunitiesHTML}</div>
            </div>
          </div>

          <div class="info-card">
            <h3>Características especiais</h3>
            <div class="info-row"><span>Base happiness</span><strong>${formatValue(data.baseHappiness)}</strong></div>
            <div class="info-row"><span>Lendário</span><strong>${data.legendary ? "Sim" : "Não"}</strong></div>
            <div class="info-row"><span>Mítico</span><strong>${data.mythical ? "Sim" : "Não"}</strong></div>
            <div class="info-row"><span>Bebê</span><strong>${data.baby ? "Sim" : "Não"}</strong></div>
          </div>
        </div>
      </div>

      <div class="tab-panel" data-panel="stats">
        <div class="info-card">
          <h3>Status base</h3>
          <div class="stats">${createStatsHTML(data.stats)}</div>
        </div>
      </div>

      <div class="tab-panel" data-panel="abilities">
        <div class="info-card">
          <h3>Habilidades</h3>
          <div class="abilities-list">${abilitiesHTML}</div>
        </div>
      </div>

      <div class="tab-panel" data-panel="moves">
        <div class="info-card">
          <h3>Movimentos</h3>
          <div class="moves-list scroll-area">${movesHTML}</div>
        </div>
      </div>

      <div class="tab-panel" data-panel="evolution">
        <div class="info-card">
          <h3>Cadeia evolutiva</h3>
          <div class="evo-list">${evolutionHTML}</div>
        </div>
      </div>

      <div class="tab-panel" data-panel="languages">
        <div class="info-card">
          <h3>Nomes em outros idiomas</h3>
          <div class="languages-list scroll-area">${languagesHTML}</div>
        </div>
      </div>
    </div>
  `;

  setupTabs();
  setupInteractiveButtons();
  updateDisplayedImages();
}

async function loadGenerations() {
  const generations = await fetchJSON("/api/generations");
  generationSelect.innerHTML = generations
    .map((gen) => `<option value="${gen.id}">Geração ${gen.id} - ${gen.name}</option>`)
    .join("");
}

async function loadGenerationPokemons(generationId) {
  const data = await fetchJSON(`/api/generation/${generationId}`);
  currentGenerationPokemons = data.pokemons;
  renderPokemonList(currentGenerationPokemons);
}

async function loadPokemonDetails(name) {
  renderLoading();

  try {
    const data = await fetchJSON(`/api/pokemon/${name}?lang=${encodeURIComponent(currentLanguage)}`);
    renderPokemonDetails(data);
  } catch (error) {
    detailScreen.innerHTML = `
      <div class="empty-state">
        <h2>Erro</h2>
        <p>Não foi possível carregar os detalhes do Pokémon.</p>
      </div>
    `;
  }
}

function filterPokemons() {
  const term = searchInput.value.trim().toLowerCase();

  const filtered = currentGenerationPokemons.filter((pokemon) => {
    return (
      pokemon.name.toLowerCase().includes(term) ||
      String(pokemon.id).includes(term)
    );
  });

  renderPokemonList(filtered);
}

generationSelect.addEventListener("change", () => {
  loadGenerationPokemons(generationSelect.value);
});

languageSelect.addEventListener("change", () => {
  currentLanguage = languageSelect.value;

  if (currentPokemonData?.originalName) {
    loadPokemonDetails(currentPokemonData.originalName);
  }
});

searchInput.addEventListener("input", filterPokemons);

async function init() {
  await loadGenerations();
  await loadGenerationPokemons(1);
}

init();