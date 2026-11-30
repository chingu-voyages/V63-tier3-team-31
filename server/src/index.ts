import express from "express";

const app = express();

app.use(express.json());

app.get("/api/hello", (_req, res) => {

  console.log("Received request to /api/hello");
  res.set("Cache-Control", "no-store");
  res.cookie("session", "dummy-guest-session", {
    httpOnly: true, 
    sameSite: "lax",
    "path": "/",
  })

  res.status(200).json(
    {
      message: "Hello from the backend!",
      user: {
        name: "Guest",
        accountType: "guest"
      }
    }
  )
});

const PORT = process.env.PORT || 8080;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});