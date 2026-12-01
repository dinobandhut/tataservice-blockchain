import { getBytes, keccak256 } from 'ethers';

interface StartMessage {
  type: 'start';
  challenge: string;
  beneficiary: string;
  target: string;
  workerIndex: number;
  totalWorkers: number;
  seedOffset: string;
}

interface StopMessage {
  type: 'stop';
}

type IncomingMessage = StartMessage | StopMessage;

let running = false;

self.onmessage = (event: MessageEvent<IncomingMessage>) => {
  const msg = event.data;
  if (msg.type === 'stop') {
    running = false;
    return;
  }

  if (msg.type === 'start') {
    running = true;
    const challengeBytes = getBytes(msg.challenge);
    const beneficiaryBytes = getBytes(msg.beneficiary);
    const targetBig = BigInt(msg.target);
    const stride = BigInt(Math.max(1, msg.totalWorkers));

    // Pre-allocate 84-byte abi.encodePacked(bytes32 challenge, address beneficiary, uint256 nonce)
    const buffer = new Uint8Array(84);
    buffer.set(challengeBytes, 0);
    buffer.set(beneficiaryBytes, 32);

    let nonce = BigInt(msg.seedOffset) + BigInt(msg.workerIndex);
    const batchSize = 2000;

    const runBatch = () => {
      if (!running) return;

      for (let i = 0; i < batchSize; i++) {
        if (!running) return;

        // Write uint256 nonce into bytes [52..83] big-endian
        let tmp = nonce;
        for (let b = 83; b >= 52; b--) {
          buffer[b] = Number(tmp & 0xffn);
          tmp >>= 8n;
          if (tmp === 0n && b <= 75) {
            // Clear upper bytes quickly when nonce fits in 64 bits
            buffer.fill(0, 52, b);
            break;
          }
        }

        const digest = keccak256(buffer);
        if (BigInt(digest) <= targetBig) {
          running = false;
          self.postMessage({
            type: 'found',
            workerIndex: msg.workerIndex,
            nonce: nonce.toString(),
            digest,
            hashesDelta: i + 1,
          });
          return;
        }
        nonce += stride;
      }

      self.postMessage({
        type: 'progress',
        workerIndex: msg.workerIndex,
        hashesDelta: batchSize,
      });

      setTimeout(runBatch, 0);
    };

    runBatch();
  }
};
