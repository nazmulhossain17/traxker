import { Router } from "express"
import { SystemController } from "../controllers/systemController"
const router = Router()
const systemController = new SystemController()

// GET /api/systems - Get all systems
router.get('/', (req, res) => systemController.getAllSystems(req, res))

// POST /api/systems/register - Register or login system
router.post('/register', (req, res) => systemController.registerOrLogin(req, res))

// POST /api/systems/screenshot - Add screenshot to latest snapshot
router.post('/screenshot', (req, res) => systemController.addScreenshot(req, res))

// GET /api/systems/:macAddress - Get system info by MAC address
router.get('/:macAddress', (req, res) => systemController.getSystemInfo(req, res))



export default router