import { MotionGlobalConfig } from "motion-utils"
import { frame } from ".."
import { frameData } from "../frame-data"
import { processFrame } from "../process-frame"
import { createRenderStep } from "../render-step"

describe("render-step", () => {
    const reportErrorSpy = jest.fn()
    let originalReportError: typeof reportError | undefined

    beforeEach(() => {
        originalReportError = (globalThis as any).reportError
        ;(globalThis as any).reportError = reportErrorSpy
        MotionGlobalConfig.useManualTiming = true
    })

    afterEach(() => {
        ;(globalThis as any).reportError = originalReportError
        reportErrorSpy.mockClear()
        MotionGlobalConfig.useManualTiming = false
    })

    test("a throwing callback is reported and later callbacks in the same frame still run", () => {
        const error = new Error("boom")
        const runNextFrame = jest.fn()
        const step = createRenderStep(runNextFrame)
        const order: string[] = []

        step.schedule(() => {
            throw error
        })
        step.schedule(() => order.push("second"))
        step.schedule(() => order.push("third"))

        expect(() => step.process(frameData)).not.toThrow()
        expect(reportErrorSpy).toHaveBeenCalledWith(error)
        expect(order).toEqual(["second", "third"])
    })

    test("a throwing keep-alive callback still requests the next frame", () => {
        const runNextFrame = jest.fn()
        const step = createRenderStep(runNextFrame)

        step.schedule(() => {
            throw new Error("boom")
        }, true)

        step.process(frameData)

        expect(reportErrorSpy).toHaveBeenCalledTimes(1)
        expect(runNextFrame).toHaveBeenCalled()
    })

    test("callbacks scheduled after a throwing frame still run on the next frame", () => {
        const runNextFrame = jest.fn()
        const step = createRenderStep(runNextFrame)
        const order: string[] = []

        step.schedule(() => {
            throw new Error("boom")
        })
        step.process(frameData)

        step.schedule(() => order.push("next frame"))
        step.process(frameData)

        expect(order).toEqual(["next frame"])
    })

    test("a throwing frame.read callback does not stop the frameloop", () => {
        const error = new Error("boom")
        const order: string[] = []

        frame.read(() => {
            throw error
        })
        frame.render(() => order.push("same-frame render"))
        processFrame(0)

        expect(reportErrorSpy).toHaveBeenCalledWith(error)
        expect(order).toEqual(["same-frame render"])

        frame.read(() => order.push("next-frame read"))
        processFrame(16)

        expect(order).toEqual(["same-frame render", "next-frame read"])
    })
})
