// Puts the frames and the sound together into one MP4 (H.264 and AAC) with the Mac's own encoder. No extra tools needed.
//   swift encode.swift frames audio/mix.wav out.mp4
import AVFoundation
import AppKit
import CoreImage

let args = CommandLine.arguments
let framesDir = args[1], audioPath = args[2], outPath = args[3]
let fps: Int32 = 30
// WIDTH, HEIGHT and BITRATE can be set for a smaller copy for the website (for example WIDTH=1280 HEIGHT=720 BITRATE=3500000).
let env = ProcessInfo.processInfo.environment
let width = Int(env["WIDTH"] ?? "") ?? 1920, height = Int(env["HEIGHT"] ?? "") ?? 1080
let bitrate = Int(env["BITRATE"] ?? "") ?? 14_000_000

let files = try! FileManager.default.contentsOfDirectory(atPath: framesDir).filter { $0.hasSuffix(".jpg") }.sorted()
print("frames:", files.count)
try? FileManager.default.removeItem(atPath: outPath)
let writer = try! AVAssetWriter(outputURL: URL(fileURLWithPath: outPath), fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true
let videoInput = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264,
  AVVideoWidthKey: width, AVVideoHeightKey: height,
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: bitrate, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoExpectedSourceFrameRateKey: 30],
])
videoInput.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: videoInput, sourcePixelBufferAttributes: [
  kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height,
])
writer.add(videoInput)

let audioAsset = AVURLAsset(url: URL(fileURLWithPath: audioPath))
let audioTrack = audioAsset.tracks(withMediaType: .audio).first!
let reader = try! AVAssetReader(asset: audioAsset)
let readerOut = AVAssetReaderTrackOutput(track: audioTrack, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM, AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false, AVSampleRateKey: 44100, AVNumberOfChannelsKey: 2])
reader.add(readerOut)
let audioInput = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 44100, AVNumberOfChannelsKey: 2, AVEncoderBitRateKey: 192_000])
audioInput.expectsMediaDataInRealTime = false
writer.add(audioInput)

writer.startWriting()
writer.startSession(atSourceTime: .zero)
reader.startReading()

func pixelBuffer(_ path: String) -> CVPixelBuffer? {
  guard let img = NSImage(contentsOfFile: path), let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else { return nil }
  var pb: CVPixelBuffer?
  CVPixelBufferCreate(nil, width, height, kCVPixelFormatType_32BGRA, [kCVPixelBufferCGImageCompatibilityKey: true, kCVPixelBufferCGBitmapContextCompatibilityKey: true] as CFDictionary, &pb)
  guard let buffer = pb else { return nil }
  CVPixelBufferLockBaseAddress(buffer, [])
  let ctx = CGContext(data: CVPixelBufferGetBaseAddress(buffer), width: width, height: height, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(buffer), space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
  ctx.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))
  CVPixelBufferUnlockBaseAddress(buffer, [])
  return buffer
}

let group = DispatchGroup()
let videoQueue = DispatchQueue(label: "video"), audioQueue = DispatchQueue(label: "audio")
var index = 0
group.enter()
videoInput.requestMediaDataWhenReady(on: videoQueue) {
  while videoInput.isReadyForMoreMediaData {
    if index >= files.count { videoInput.markAsFinished(); group.leave(); return }
    autoreleasepool {
      if let pb = pixelBuffer("\(framesDir)/\(files[index])") {
        adaptor.append(pb, withPresentationTime: CMTime(value: CMTimeValue(index), timescale: fps))
      }
      index += 1
    }
  }
}
group.enter()
audioInput.requestMediaDataWhenReady(on: audioQueue) {
  while audioInput.isReadyForMoreMediaData {
    if let sample = readerOut.copyNextSampleBuffer() { audioInput.append(sample) } else { audioInput.markAsFinished(); group.leave(); return }
  }
}
group.wait()
writer.finishWriting { print("done:", writer.status.rawValue, writer.error as Any); exit(0) }
RunLoop.main.run()
