const express = require("express");
const axios = require("axios");

const router = express.Router();
const API = "https://pokeapi.co/api/v2";

const GENERATION_NAMES = {
  1: "Kanto",
  2: "Johto",
  3: "Hoenn",
  4: "Sinnoh",
  5: "Unova",
  6: "Kalos",
  7: "Alola",
  8: "Galar",
  9: "Paldea",
};

function pickLanguageEntry(list, language) {
  if (!Array.isArray(list) || list.length === 0) return null;

  return (
    list.find((item) => item?.language?.name === language) ||
    list.find((item) => item?.language?.name === "pt-BR") ||
    list.find((item) => item?.language?.name === "en") ||
    list[0] ||
    null
  );
}

function cleanFlavorText(text = "") {
  return String(text).replace(/\f/g, " ").replace(/\n/g, " ").replace(/\r/g, " ").trim();
}

function getPokemonIdFromUrl(url = "") {
  const parts = String(url).split("/").filter(Boolean);
  return Number(parts[parts.length - 1]);
}

function getOfficialArtwork(pokemon) {
  return (
    pokemon?.sprites?.other?.["official-artwork"]?.front_default ||
    pokemon?.sprites?.front_default ||
    ""
  );
}

function getShinyArtwork(pokemon) {
  return (
    pokemon?.sprites?.other?.["official-artwork"]?.front_shiny ||
    pokemon?.sprites?.front_shiny ||
    ""
  );
}

function getAnimatedSprite(pokemon) {
  return (
    pokemon?.sprites?.versions?.["generation-v"]?.["black-white"]?.animated?.front_default ||
    pokemon?.sprites?.front_default ||
    ""
  );
}

function getAnimatedShinySprite(pokemon) {
  return (
    pokemon?.sprites?.versions?.["generation-v"]?.["black-white"]?.animated?.front_shiny ||
    pokemon?.sprites?.front_shiny ||
    ""
  );
}

async function buildEvolutionChain(chainNode, language) {
  const result = [];

  async function walk(node) {
    if (!node?.species?.name) return;

    try {
      const speciesResponse = await axios.get(node.species.url);
      const pokemonResponse = await axios.get(`${API}/pokemon/${node.species.name}`);

      const species = speciesResponse.data;
      const pokemon = pokemonResponse.data;

      const translatedName =
        pickLanguageEntry(species.names, language)?.name ||
        pickLanguageEntry(species.names, "en")?.name ||
        species.name;

      result.push({
        id: pokemon.id,
        name: translatedName,
        originalName: species.name,
        image: getOfficialArtwork(pokemon),
      });
    } catch (err) {
      result.push({
        id: getPokemonIdFromUrl(node.species.url),
        name: node.species.name,
        originalName: node.species.name,
        image: "",
      });
    }

    if (Array.isArray(node.evolves_to)) {
      for (const evo of node.evolves_to) {
        await walk(evo);
      }
    }
  }

  await walk(chainNode);
  return result;
}

function dedupeByName(items = []) {
  const seen = new Set();
  return items.filter((item) => {
    if (!item?.name || seen.has(item.name)) return false;
    seen.add(item.name);
    return true;
  });
}

router.get("/generations", async (req, res) => {
  try {
    const response = await axios.get(`${API}/generation`);
    const generations = response.data.results.map((gen, index) => ({
      id: index + 1,
      key: gen.name,
      name: GENERATION_NAMES[index + 1] || gen.name,
    }));

    res.json(generations);
  } catch (error) {
    console.error("ERRO GERAÇÕES:", error?.response?.data || error.message || error);
    res.status(500).json({ error: "Erro ao buscar gerações." });
  }
});

router.get("/generation/:id", async (req, res) => {
  try {
    const response = await axios.get(`${API}/generation/${req.params.id}`);
    const generation = response.data;
    const generationId = Number(req.params.id);

    const pokemons = generation.pokemon_species
      .map((species) => ({
        id: getPokemonIdFromUrl(species.url),
        name: species.name,
      }))
      .sort((a, b) => a.id - b.id);

    res.json({
      id: generation.id,
      key: generation.name,
      name: GENERATION_NAMES[generationId] || generation.name,
      pokemons,
    });
  } catch (error) {
    console.error("ERRO GERAÇÃO:", error?.response?.data || error.message || error);
    res.status(500).json({ error: "Erro ao buscar Pokémon da geração." });
  }
});

router.get("/pokemon/:name", async (req, res) => {
  const { name } = req.params;
  const language = req.query.lang || "pt-BR";

  try {
    const pokemonRes = await axios.get(`${API}/pokemon/${name}`);
    const speciesRes = await axios.get(`${API}/pokemon-species/${name}`);

    const pokemon = pokemonRes.data;
    const species = speciesRes.data;

    const typeResponses = await Promise.all(
      (pokemon.types || []).map((t) => axios.get(t.type.url))
    );

    const abilityResponses = await Promise.all(
      (pokemon.abilities || []).map((a) => axios.get(a.ability.url))
    );

    let evolutionChain = [];
    if (species?.evolution_chain?.url) {
      try {
        const evolutionResponse = await axios.get(species.evolution_chain.url);
        evolutionChain = await buildEvolutionChain(evolutionResponse.data.chain, language);
      } catch (evoError) {
        console.error("ERRO EVOLUTION:", evoError?.response?.data || evoError.message || evoError);
      }
    }

    const translatedName =
      pickLanguageEntry(species.names, language)?.name ||
      pickLanguageEntry(species.names, "en")?.name ||
      pokemon.name;

    const genus =
      pickLanguageEntry(species.genera, language)?.genus ||
      pickLanguageEntry(species.genera, "en")?.genus ||
      "Unknown";

    const flavorText =
      cleanFlavorText(pickLanguageEntry(species.flavor_text_entries, language)?.flavor_text) ||
      cleanFlavorText(pickLanguageEntry(species.flavor_text_entries, "en")?.flavor_text) ||
      "Sem descrição.";

    const types = (pokemon.types || []).map((item, index) => {
      const typeData = typeResponses[index]?.data;

      return {
        key: item.type.name,
        name:
          pickLanguageEntry(typeData?.names, language)?.name ||
          pickLanguageEntry(typeData?.names, "en")?.name ||
          item.type.name,
      };
    });

    const abilities = (pokemon.abilities || []).map((item, index) => {
      const abilityData = abilityResponses[index]?.data;

      return {
        key: item.ability.name,
        name:
          pickLanguageEntry(abilityData?.names, language)?.name ||
          pickLanguageEntry(abilityData?.names, "en")?.name ||
          item.ability.name,
        hidden: item.is_hidden,
        effect:
          pickLanguageEntry(abilityData?.effect_entries, language)?.effect ||
          pickLanguageEntry(abilityData?.effect_entries, "en")?.effect ||
          "Sem descrição.",
      };
    });

    const stats = (pokemon.stats || []).map((stat) => ({
      key: stat.stat.name,
      value: stat.base_stat,
    }));

    const moves = (pokemon.moves || []).slice(0, 80).map((move) => move.move.name);

    const damageRelationsRaw = typeResponses.map((res) => res?.data?.damage_relations).filter(Boolean);

    const weaknesses = dedupeByName(
      damageRelationsRaw.flatMap((rel) =>
        (rel.double_damage_from || []).map((type) => ({ name: type.name }))
      )
    );

    const resistances = dedupeByName(
      damageRelationsRaw.flatMap((rel) =>
        (rel.half_damage_from || []).map((type) => ({ name: type.name }))
      )
    );

    const immunities = dedupeByName(
      damageRelationsRaw.flatMap((rel) =>
        (rel.no_damage_from || []).map((type) => ({ name: type.name }))
      )
    );

    res.json({
      id: pokemon.id,
      name: translatedName,
      originalName: pokemon.name,
      genus,
      flavorText,
      image: getOfficialArtwork(pokemon),
      shinyImage: getShinyArtwork(pokemon),
      animatedImage: getAnimatedSprite(pokemon),
      animatedShinyImage: getAnimatedShinySprite(pokemon),
      cry: pokemon?.cries?.latest || pokemon?.cries?.legacy || "",
      height: pokemon.height,
      weight: pokemon.weight,
      baseExperience: pokemon.base_experience,
      order: pokemon.order,
      types,
      abilities,
      stats,
      moves,
      evolutionChain,
      weaknesses,
      resistances,
      immunities,
      generation: species?.generation?.name || "",
      habitat: species?.habitat?.name || "unknown",
      shape: species?.shape?.name || "unknown",
      color: species?.color?.name || "unknown",
      captureRate: species?.capture_rate ?? 0,
      baseHappiness: species?.base_happiness ?? 0,
      legendary: !!species?.is_legendary,
      mythical: !!species?.is_mythical,
      baby: !!species?.is_baby,
      languagesAvailable: (species.names || []).map((n) => ({
        code: n.language.name,
        name: n.name,
      })),
    });
  } catch (error) {
    console.error("ERRO DETALHADO:", error?.response?.data || error.message || error);
    res.status(500).json({ error: "Erro ao buscar detalhes do Pokémon." });
  }
});

module.exports = router;