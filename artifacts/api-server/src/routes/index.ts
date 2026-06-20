import { Router, type IRouter } from "express";
import healthRouter from "./health";
import legacyRouter from "./legacy";
import assistantRouter from "./assistant";

const router: IRouter = Router();

router.use(healthRouter);
router.use(assistantRouter);
router.use(legacyRouter);

export default router;
