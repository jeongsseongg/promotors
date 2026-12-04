import AppKit
import Foundation
import Vision

guard CommandLine.arguments.count >= 3,
      let image = NSImage(contentsOfFile: CommandLine.arguments[1]),
      let bitmap = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
    fputs("Screen image unavailable\n", stderr); exit(1)
}
let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.recognitionLanguages = ["ko-KR", "en-US"]
request.usesLanguageCorrection = false
do {
    try VNImageRequestHandler(cgImage: bitmap).perform([request])
    let lines = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    let normalize: (String) -> String = { $0.components(separatedBy: .whitespacesAndNewlines).joined() }
    let source = normalize(lines.joined(separator: "\n"))
    let expected = Array(CommandLine.arguments.dropFirst(2)) + ["실제 발송 없음"]
    let missing = expected.filter { !source.contains(normalize($0)) }
    guard missing.isEmpty else {
        fputs("Required native screen text missing: \(missing.joined(separator: ", "))\n", stderr)
        print(lines.joined(separator: "\n")); exit(1)
    }
    print("Native screen text verified: " + expected.joined(separator: ", "))
} catch {
    fputs("Native screen OCR failed\n", stderr); exit(1)
}
