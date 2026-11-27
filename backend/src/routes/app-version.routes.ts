import { Router } from "express";
import { getAppRelease } from "../config/app-release";

const router = Router();

/**
 * Version minimale de l'application mobile. Route publique : l'app doit pouvoir
 * vérifier la mise à jour avant même la connexion du client.
 */
router.get("/", (_req, res) => {
  res.json(getAppRelease());
});

export default router;