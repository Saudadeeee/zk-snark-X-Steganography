// Every term the chapters link with term()/[[...]]. `chapter` is where it is explained.
// Keys are lower case; `term` is the display form.

const entries = [
  // Overview
  ["stego video", "Stego video", "The video after the hidden bits are written. It plays like the original and has almost the same size.", 0],
  ["cover", "Cover video", "The original video before anything is hidden in it.", 0],
  ["steganography", "Steganography", "Hiding data inside ordinary-looking media so that nobody notices it is there. Encryption hides what a message says; steganography hides that a message exists.", 0],
  ["sidecar", "Sidecar file", "A separate file that travels next to the video (for example a signature file). This project needs none: everything the verifier needs is inside the video.", 0],
  ["issuer", "Issuer", "The party that publishes the signed relation registry and, in registered mode, issues credentials to holders.", 0],
  ["holder", "Holder", "The party that embeds a proof in its video (for example a camera or a newsroom). It knows the secret opening of a commitment.", 0],
  ["verifier", "Verifier", "The party that checks a video. It needs the stego video, the sync key, the issuer's public key and a session challenge it issued, nothing else.", 0],

  // Part I
  ["frame", "Frame", "One still picture of a video. Video plays frames fast enough (for example 30 per second) that the eye sees motion.", 1],
  ["yuv", "YUV", "Colour stored as brightness (Y, luma) plus two colour-difference planes (U and V). Codecs work on YUV, not on red, green and blue.", 1],
  ["luma", "Luma (Y)", "The brightness plane of a frame. All carriers of this project are in luma blocks.", 1],
  ["macroblock", "Macroblock", "A 16 x 16 pixel square. H.264 codes a frame macroblock by macroblock; a CIF frame (352 x 288) has 396.", 1],
  ["4x4 block", "4x4 block", "H.264 splits each macroblock's luma into sixteen 4 x 4 blocks and codes the prediction error of each one with a small integer transform.", 1],
  ["coefficient", "Coefficient", "One number of a transformed block: how strongly one frequency pattern is present. After quantisation most coefficients are 0.", 1],
  ["ac", "AC coefficient", "Any of the 15 non-flat coefficients of a 4 x 4 block (edges, texture). The flat one is the DC coefficient.", 1],
  ["quantisation", "Quantisation", "Dividing coefficients by a step size and rounding. This is where H.264 throws information away.", 1],
  ["qp", "QP", "Quantisation parameter, 0 to 51. +6 QP doubles the step size. Lower QP = higher quality, bigger file, more carriers.", 1],
  ["level", "Level", "The value of a non-zero quantised coefficient, for example -3 or +12.", 1],
  ["cavlc", "CAVLC", "Context-Adaptive Variable-Length Coding: how H.264 Baseline profile writes coefficients as bits. The main code path of this project patches CAVLC.", 1],
  ["cabac", "CABAC", "Context-Adaptive Binary Arithmetic Coding: the entropy coder of H.264 Main and High profile. A separate code path (src/bitstream/cabac/) supports it.", 1],
  ["h.264", "H.264 / AVC", "The most widely used video compression standard (ITU-T H.264, ISO/IEC 14496-10).", 1],
  ["nal unit", "NAL unit", "One packet of an H.264 file: a parameter set, a slice of a picture, and so on.", 1],
  ["idr", "IDR frame", "A key frame coded only from its own pixels. Decoding can start at an IDR frame.", 1],
  ["p-frame", "P-frame", "A frame coded as differences to earlier frames. Smaller than an IDR frame, but it depends on them.", 1],
  ["gop", "GOP", "Group of pictures: one IDR frame and the P-frames that follow it. GOP 1 means every frame is an IDR frame (all-intra), the project's default.", 1],

  ["carrier", "Carrier", "One place in the compressed video that can hold one hidden bit without breaking the file, and that the verifier can find again from the stego video alone.", 2],
  ["magnitude-lsb", "Magnitude-LSB carrier", "The first suitable AC coefficient with |level| >= 4 in a 4 x 4 luma block; the hidden bit is the lowest bit of |level| (4 <-> 5, 6 <-> 7). Hard to detect, low capacity.", 2],
  ["t1 sign", "T1 sign carrier", "The sign of a trailing +1/-1 coefficient. CAVLC writes it as one raw bit, so flipping it keeps the file length. High capacity, easier to detect.", 2],
  ["stc", "STC (syndrome-trellis code)", "A coding trick (Filler, Judas, Fridrich 2011) that hides a message with fewer changes than one change per two bits, by choosing which carriers to change.", 2],
  ["capacity", "Capacity", "How many hidden bits a video offers. It depends on the clip, the QP, the number of frames and the carrier type.", 2],
  ["psnr", "PSNR", "Peak signal-to-noise ratio in dB: how close two pictures are. Above about 40 dB differences are usually invisible.", 2],
  ["ssim", "SSIM", "Structural similarity index, 0 to 1: a perceptual similarity score. 1 means identical.", 2],

  ["sync key", "Sync key", "A 32-byte secret shared by holder and verifier (ZKSTEGO_LATTICEZK_SYNC_KEY_HEX). It decides the order in which carriers are filled.", 3],
  ["blind extraction", "Blind extraction", "Reading the hidden bits from the stego video alone, without the cover video or a side file.", 3],
  ["keyed order", "Keyed carrier order", "The carrier positions sorted by SHA-256(key, position). Without the key the order looks random; with it, embedder and verifier get the same order.", 3],
  ["chunk", "Chunk (ZKBC)", "One piece of the hidden data with a 23-byte header (magic ZKBC, index, count, sizes, CRC-32). Each piece goes into one segment of the video.", 3],
  ["placeholder envelope", "Placeholder envelope", "An all-zero envelope of exactly the real envelope's length. Embedding first lays it out so the carrier positions are fixed before the proof exists.", 3],
  ["canonical chunking", "Canonical chunking", "The one and only way to cut a given envelope into chunks. The verifier rejects any other framing, even one that would decode to the same bytes.", 3],
  ["canonical digest", "Canonical video digest", "SHA-256 of the video with every carrier normalised to a fixed value. Cover and stego give the same digest; any other edit changes it.", 3],

  // Part II
  ["quantum computer", "Quantum computer", "A computer that uses quantum effects. A large one would run Shor's algorithm and break RSA and elliptic curves. None that large exists yet.", 4],
  ["shor", "Shor's algorithm", "A quantum algorithm (1994) that factors numbers and computes discrete logarithms fast. It breaks RSA, ECDSA and pairing-based proofs such as Groth16.", 4],
  ["grover", "Grover's algorithm", "A quantum search algorithm (1996). It speeds up brute force by a square root, so 256-bit hashes keep about 128 bits of security.", 4],
  ["pqc", "Post-quantum cryptography", "Cryptography that runs on normal computers but is believed to resist quantum computers too. Lattices are the main family.", 4],
  ["harvest now", "Harvest now, decrypt later", "Recording data or signatures today to attack them once a quantum computer exists. Long-lived evidence, such as video provenance, is exposed to it.", 4],
  ["ml-dsa", "ML-DSA", "Module-Lattice Digital Signature Algorithm, NIST FIPS 204 (2024), formerly CRYSTALS-Dilithium. This project signs its registry with ML-DSA-65.", 4],
  ["ml-kem", "ML-KEM", "Module-Lattice Key Encapsulation Mechanism, NIST FIPS 203 (2024), formerly CRYSTALS-Kyber.", 4],

  ["lattice", "Lattice", "All integer combinations of a few basis vectors: a regular grid of points in n dimensions.", 5],
  ["basis", "Basis", "The vectors that generate a lattice. Many bases give the same lattice; short, nearly orthogonal ones are 'good', long skewed ones are 'bad'.", 5],
  ["svp", "SVP", "Shortest Vector Problem: find the shortest non-zero point of a lattice. Easy in 2 dimensions, believed hard in hundreds.", 5],
  ["cvp", "CVP", "Closest Vector Problem: find the lattice point nearest to a given point.", 5],
  ["bkz", "BKZ", "The standard lattice-reduction algorithm. Its cost grows exponentially with its block size beta, which sets the security estimate.", 5],
  ["core-svp", "Core-SVP", "A conservative cost model: one SVP call in dimension beta costs 2^(0.292 beta) classically and 2^(0.265 beta) on a quantum computer.", 5],

  ["polynomial ring", "Polynomial ring R_q", "Polynomials with coefficients mod q, reduced mod X^N + 1. Here N = 256 and q = 2^30 - 35. One ring element packs 256 numbers.", 6],
  ["negacyclic", "Negacyclic multiplication", "Multiplying in Z_q[X]/(X^N + 1): a coefficient that runs past X^(N-1) wraps around to the start with a minus sign.", 6],
  ["module", "Module", "A vector or matrix whose entries are ring elements. 'Module-SIS' and 'Module-LWE' are SIS and LWE over such vectors.", 6],
  ["modulus", "Modulus q", "The number all arithmetic is reduced by. Production uses the prime q = 2^30 - 35 = 1073741789.", 6],

  ["sis", "SIS", "Short Integer Solution: given a random matrix A, find a short non-zero x with A x = 0 mod q. Hard; this is what makes the commitment binding.", 7],
  ["msis", "Module-SIS (MSIS)", "SIS with ring elements. Breaking BDLOP binding means solving MSIS.", 7],
  ["lwe", "LWE", "Learning With Errors: recover s from A and b = A s + e mod q, where e is small noise. Without the noise it is easy linear algebra; with it, believed hard.", 7],
  ["mlwe", "Module-LWE (MLWE)", "LWE with ring elements. If MLWE is hard, a BDLOP commitment reveals nothing about the message (hiding).", 7],
  ["infinity norm", "Infinity norm", "The largest absolute value among all coefficients of a vector. 'Short' in this project means a small infinity norm.", 7],

  // Part III
  ["zkp", "Zero-knowledge proof", "A proof that a statement is true which reveals nothing beyond that fact.", 8],
  ["completeness", "Completeness", "An honest prover always convinces the verifier.", 8],
  ["soundness", "Soundness", "A cheating prover convinces the verifier only with negligible probability.", 8],
  ["zero-knowledge", "Zero-knowledge property", "The verifier learns nothing it could not have produced itself without the secret.", 8],
  ["challenge", "Challenge", "The random value the verifier picks after the prover has committed. In this project it is a polynomial with 60 coefficients +1/-1.", 8],
  ["sigma protocol", "Sigma protocol", "Three-move proof: commit (w), challenge (c), response (z).", 8],
  ["fiat-shamir", "Fiat-Shamir transform", "Replacing the verifier's random challenge by a hash of everything said so far. The proof becomes a single message that anyone can check.", 8],
  ["random oracle", "Random oracle model", "The proof model where a hash function is treated as a perfectly random function. Fiat-Shamir security is proven in it.", 8],
  ["qrom", "Quantum random oracle model", "The random oracle model for attackers who can query the hash in quantum superposition. Proofs there are harder; see Don-Fehr-Majenz-Schaffner 2019.", 8],

  ["commitment", "Commitment", "A sealed envelope for a value: publish it now, open it later. It must be binding and hiding.", 9],
  ["binding", "Binding", "After committing, you cannot open the commitment to a different value. For BDLOP this rests on Module-SIS.", 9],
  ["hiding", "Hiding", "The commitment reveals nothing about the committed value. For BDLOP this rests on Module-LWE.", 9],
  ["bdlop", "BDLOP", "The lattice commitment scheme of Baum, Damgard, Lyubashevsky, Oechsner and Peikert (SCN 2018). t1 = B1 r, t2 = <b2, r> + m.", 9],
  ["randomness", "Commitment randomness r", "The secret short vector (coefficients -1, 0, +1) used to make a commitment. Knowing r and m is knowing the opening.", 9],
  ["transparent setup", "Transparent setup", "Public parameters derived from a hash of a public label. No secret was ever involved, so there is nothing to leak. BDLOP keys here are transparent.", 9],

  ["opening proof", "Opening proof", "A zero-knowledge proof that the prover knows a (relaxed) opening of a commitment, bound by Fiat-Shamir to a statement.", 10],
  ["rejection sampling", "Rejection sampling (aborts)", "Throwing away a response z that would leak information about the secret, and trying again with a fresh mask.", 10],
  ["mask", "Mask y", "A fresh random vector with coefficients in [-gamma + 1, gamma] that hides the secret in the response z = y + c r.", 10],
  ["response", "Response z", "z = y + c r. Sent in the proof; accepted only if every coefficient is at most B = gamma - kappa in absolute value.", 10],
  ["relaxed opening", "Relaxed opening", "What the opening proof actually guarantees: a short opening with a small extra factor, not exactly the original (m, r). Standard for lattice proofs.", 10],
  ["hedged mask", "Hedged mask key", "The mask seed is a hash of fresh randomness and the secret. Even a broken random-number generator does not repeat masks for different statements.", 10],

  ["parameter set", "Parameter set", "The numbers N, q, n, lambda, kappa, gamma that fix sizes and security. Production is bdlop-open-128-v3.", 11],
  ["parameter id", "Parameter id", "SHA3-256 of a fixed domain string and the parameter values. It names the parameter set inside every proof and statement.", 11],
  ["lattice estimator", "Lattice estimator", "The open-source tool (Albrecht et al.) that estimates attack cost for LWE and SIS parameters.", 11],
  ["security bits", "Bits of security", "k bits means the best known attack costs about 2^k operations. 128 is the usual target.", 11],

  // Part IV
  ["statement", "Statement", "The 274 public bytes the proof is about: which relation, parameters, registry, session, codec policy, carriers and video.", 12],
  ["statement id", "Statement id", "SHA3-256 of a domain string and the statement bytes. The proof is bound to it.", 12],
  ["domain separation", "Domain separation", "Prefixing every hash input with a fixed, unique label so that a hash made for one purpose can never be reused for another.", 12],
  ["positions hash", "Positions hash", "SHA-256 over the list of carrier positions. Binds the proof to where the bits sit.", 12],
  ["video commitment", "Video commitment", "SHA-256 of a domain string and the canonical video digest. Binds the proof to the picture content.", 12],
  ["codec policy", "Codec policy", "Names how the video must be parsed and digested (for example H.264 Baseline, CAVLC, digest v2). The verifier pins it.", 12],

  ["registry", "Relation registry", "A JSON list of allowed relations, signed by the issuer with ML-DSA-65 and stamped with an epoch.", 13],
  ["relation id", "Relation id", "Hash of what is proven: parameter set, carrier profile, codec policy and, in registered mode, the credential.", 13],
  ["epoch", "Epoch", "A counter in the registry. The verifier refuses registries older than its minimum epoch, which revokes old entries.", 13],
  ["envelope", "Envelope", "The bytes hidden in the video: a magic word (ZKLB or ZKLR), version, parameter id, session challenge, and commitment and/or proof.", 13],
  ["in-band", "In-band mode (ZKLB)", "The envelope carries the commitment and the proof. The verifier learns that someone knows the opening of that commitment, not who.", 13],
  ["registered", "Registered mode (ZKLR)", "The commitment is a credential recorded in the registry; the envelope carries only the proof. The verifier learns that the holder of that credential made the proof.", 13],
  ["credential", "Credential", "A BDLOP commitment whose opening only the holder knows. The issuer records it in the registry.", 13],
  ["verifier pins", "Verifier pins", "The values the verifier fixes in advance: relation id, parameter id, registry root and epoch, codec policy, carrier profile.", 13],

  ["session challenge", "Session challenge", "32 random bytes the verifier issues before the video is made. The proof must include it, and each challenge is accepted once.", 14],
  ["replay", "Replay attack", "Re-submitting a proof that was valid once. One-use session challenges stop it.", 14],
  ["epoch beacon", "Epoch beacon", "An ML-DSA-signed challenge for a time window, for offline use. Replay protection is then per verifier only.", 14],
  ["ttl", "TTL", "Time to live. A session challenge expires after 300 seconds by default.", 14],

  ["misconfiguration", "Misconfiguration error", "A ValueError the verifier raises when its own settings are wrong. Problems with the video never raise; they return valid=False.", 15],

  // Part V
  ["steganalysis", "Steganalysis", "Trying to detect that a medium carries hidden data, with statistics or machine learning.", 17],
  ["p_e", "P_E", "Detector error rate (average of false alarms and misses). 0.5 = coin flip, the detector learned nothing; 0 = perfect detection.", 17],
  ["auc", "AUC", "Area under the ROC curve. 0.5 = random guessing, 1.0 = perfect detector.", 17],
  ["cnn", "CNN", "Convolutional neural network. Used here as a learned steganalysis detector.", 17],
  ["transcoding", "Transcoding", "Decoding and re-encoding a video (for example by a social network). It destroys the hidden bits of this system; robust mode is a separate design.", 17],
  ["constant time", "Constant-time code", "Code whose running time and memory access do not depend on secrets. The Python reference is not constant time.", 17],
  ["side channel", "Side channel", "Leaking secrets through time, power or cache behaviour instead of through the output.", 17],

  ["groth16", "Groth16", "A pairing-based zk-SNARK (Groth 2016) with 128-byte-class proofs. Needs a trusted setup per circuit and is broken by Shor's algorithm.", 18],
  ["snark", "zk-SNARK", "Zero-knowledge succinct non-interactive argument of knowledge: very short proofs, very fast verification.", 18],
  ["trusted setup", "Trusted setup", "A ceremony that creates public parameters from a secret. If the secret (toxic waste) leaks, false proofs can be made.", 18],
];

export const GLOSSARY = Object.fromEntries(entries.map(([key, term, short, chapter]) => [key, { key, term, short, chapter }]));
