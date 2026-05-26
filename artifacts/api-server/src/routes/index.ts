import { Router, type IRouter } from "express";
import healthRouter from "./health";
import coachRouter from "./coach";
import mapRouter from "./map";
import fishRoutes from "./fish";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/coach", coachRouter);
router.use(mapRouter);
router.use("/", fishRoutes);

export default router;
