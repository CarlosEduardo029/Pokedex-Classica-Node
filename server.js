const express = require("express");
const cors = require("cors");
const pokemonRoutes = require("./routes/pokemon");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.static("public"));
app.use("/api", pokemonRoutes);

app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
