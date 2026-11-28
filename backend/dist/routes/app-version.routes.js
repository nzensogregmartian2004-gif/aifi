"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const app_release_1 = require("../config/app-release");
const router = (0, express_1.Router)();
/**
 * Version minimale de l'application mobile. Route publique : l'app doit pouvoir
 * vérifier la mise à jour avant même la connexion du client.
 */
router.get("/", (_req, res) => {
    res.json((0, app_release_1.getAppRelease)());
});
exports.default = router;
