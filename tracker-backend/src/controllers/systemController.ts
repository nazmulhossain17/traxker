// controllers/systemController.ts
import { Request, Response } from 'express'
import { db } from '../db'
import { systems, systemSnapshots } from '../db/schema'
import { eq, and } from 'drizzle-orm'

interface SystemInfoRequest {
  hostname: string
  username: string
  platform: string
  osType: string
  osRelease: string
  osVersion: string
  arch: string
  ipAddress: string
  macAddress: string
  cpuModel: string
  cpuCores: number
  cpuSpeed: string
  totalMemory: string
  freeMemory: string
  usedMemory: string
  memoryUsagePercent: string
  cpuLoad: string
  uptime: string
  diskInfo: any[]
}

interface ScreenshotRequest {
  macAddress: string
  screenshotUrl: string
}

export class SystemController {
  // Register or login system
  async registerOrLogin(req: Request, res: Response) {
    try {
      const systemInfo: SystemInfoRequest = req.body

      // Validate required fields
      if (!systemInfo.macAddress) {
        return res.status(400).json({
          success: false,
          message: 'MAC address is required',
        })
      }

      // Check if system exists by MAC address (unique identifier)
      const existingSystem = await db.query.systems.findFirst({
        where: eq(systems.macAddress, systemInfo.macAddress),
      })

      if (existingSystem) {
        // System exists - update last seen and other dynamic info
        const [updatedSystem] = await db
          .update(systems)
          .set({
            hostname: systemInfo.hostname, // Update hostname in case it changed
            ipAddress: systemInfo.ipAddress,
            isActive: true,
            lastSeen: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(systems.id, existingSystem.id))
          .returning()

        // Create snapshot
        const [snapshot] = await db
          .insert(systemSnapshots)
          .values({
            systemId: existingSystem.id,
            freeMemory: systemInfo.freeMemory,
            usedMemory: systemInfo.usedMemory,
            memoryUsagePercent: systemInfo.memoryUsagePercent,
            cpuLoad: systemInfo.cpuLoad,
            uptime: systemInfo.uptime,
            diskInfo: systemInfo.diskInfo,
            screenshots: [],
          })
          .returning()

        return res.json({
          success: true,
          message: 'System logged in successfully',
          isNewSystem: false,
          system: updatedSystem,
          snapshotId: snapshot.id,
        })
      }

      // New system - register
      const [newSystem] = await db
        .insert(systems)
        .values({
          hostname: systemInfo.hostname,
          username: systemInfo.username,
          platform: systemInfo.platform,
          osType: systemInfo.osType,
          osRelease: systemInfo.osRelease,
          osVersion: systemInfo.osVersion,
          arch: systemInfo.arch,
          ipAddress: systemInfo.ipAddress,
          macAddress: systemInfo.macAddress,
          cpuModel: systemInfo.cpuModel,
          cpuCores: systemInfo.cpuCores,
          cpuSpeed: systemInfo.cpuSpeed,
          totalMemory: systemInfo.totalMemory,
        })
        .returning()

      // Create initial snapshot
      const [snapshot] = await db
        .insert(systemSnapshots)
        .values({
          systemId: newSystem.id,
          freeMemory: systemInfo.freeMemory,
          usedMemory: systemInfo.usedMemory,
          memoryUsagePercent: systemInfo.memoryUsagePercent,
          cpuLoad: systemInfo.cpuLoad,
          uptime: systemInfo.uptime,
          diskInfo: systemInfo.diskInfo,
          screenshots: [],
        })
        .returning()

      return res.status(201).json({
        success: true,
        message: 'System registered successfully',
        isNewSystem: true,
        system: newSystem,
        snapshotId: snapshot.id,
      })
    } catch (error) {
      console.error('Error in registerOrLogin:', error)
      return res.status(500).json({
        success: false,
        message: 'Failed to register or login system',
        error: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  }

  // Add screenshot to the latest snapshot
  async addScreenshot(req: Request, res: Response) {
    try {
      const { macAddress, screenshotUrl }: ScreenshotRequest = req.body

      if (!macAddress || !screenshotUrl) {
        return res.status(400).json({
          success: false,
          message: 'macAddress and screenshotUrl are required',
        })
      }

      // Find system by MAC address
      const system = await db.query.systems.findFirst({
        where: eq(systems.macAddress, macAddress),
      })

      if (!system) {
        return res.status(404).json({
          success: false,
          message: 'System not found',
        })
      }

      // Get the latest snapshot for this system
      const latestSnapshot = await db.query.systemSnapshots.findFirst({
        where: eq(systemSnapshots.systemId, system.id),
        orderBy: (snapshots, { desc }) => [desc(snapshots.createdAt)],
      })

      if (!latestSnapshot) {
        return res.status(404).json({
          success: false,
          message: 'No snapshot found for this system',
        })
      }

      // Add screenshot to the array
      const currentScreenshots = (latestSnapshot.screenshots as string[]) || []
      const updatedScreenshots = [...currentScreenshots, screenshotUrl]

      const [updatedSnapshot] = await db
        .update(systemSnapshots)
        .set({
          screenshots: updatedScreenshots,
        })
        .where(eq(systemSnapshots.id, latestSnapshot.id))
        .returning()

      return res.json({
        success: true,
        message: 'Screenshot added successfully',
        snapshot: updatedSnapshot,
        screenshotCount: updatedScreenshots.length,
      })
    } catch (error) {
      console.error('Error in addScreenshot:', error)
      return res.status(500).json({
        success: false,
        message: 'Failed to add screenshot',
        error: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  }

  // Get system info with all snapshots
  async getSystemInfo(req: Request, res: Response) {
    try {
      const { macAddress } = req.params

      const system = await db.query.systems.findFirst({
        where: eq(systems.macAddress, macAddress),
        with: {
          snapshots: {
            orderBy: (snapshots, { desc }) => [desc(snapshots.createdAt)],
            limit: 50, // Get last 50 snapshots
          },
        },
      })

      if (!system) {
        return res.status(404).json({
          success: false,
          message: 'System not found',
        })
      }

      return res.json({
        success: true,
        system,
      })
    } catch (error) {
      console.error('Error in getSystemInfo:', error)
      return res.status(500).json({
        success: false,
        message: 'Failed to get system info',
        error: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  }

  // Get all systems
  async getAllSystems(req: Request, res: Response) {
    try {
      const allSystems = await db.query.systems.findMany({
        orderBy: (systems, { desc }) => [desc(systems.lastSeen)],
      })

      return res.json({
        success: true,
        count: allSystems.length,
        systems: allSystems,
      })
    } catch (error) {
      console.error('Error in getAllSystems:', error)
      return res.status(500).json({
        success: false,
        message: 'Failed to get systems',
        error: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  }

  // Mark system as inactive
  async markInactive(req: Request, res: Response) {
    try {
      const { macAddress } = req.params

      const [updatedSystem] = await db
        .update(systems)
        .set({
          isActive: false,
          updatedAt: new Date(),
        })
        .where(eq(systems.macAddress, macAddress))
        .returning()

      if (!updatedSystem) {
        return res.status(404).json({
          success: false,
          message: 'System not found',
        })
      }

      return res.json({
        success: true,
        message: 'System marked as inactive',
        system: updatedSystem,
      })
    } catch (error) {
      console.error('Error in markInactive:', error)
      return res.status(500).json({
        success: false,
        message: 'Failed to mark system as inactive',
        error: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  }
}