"""Keep source/art provenance outside the strict runtime media index."""
import hashlib
import json
from pathlib import Path
import re

NAME='fighting-products-v072-authority.json'
WITHDRAWN_CODE_SEALS={'3a0dfdfc46a4383b9dc7da5ea1122c68544e6b3eed1607e6b8fa7f521ae31bf7'}
OWNER_CODE_SEAL='0c11d38d307bd2517d7cbe5c8e6b731be50c0dd3eb2322fb522167444183653a'
READY_STATUS='ROOT_REVIEWED_V6_CANDIDATE_READY'
ARTWORK_SCOPE='OWNER_SEALED_V6_GENERIC_COMPETITION_CATEGORY_CANDIDATE'

def validate(plan,authority):
    if plan['ownerSealSha256'] in WITHDRAWN_CODE_SEALS:
        raise ValueError('Foxy V3 code was withdrawn for the LAN roomCode collision; it cannot be relabeled build-ready')
    contract=authority.get('finalIntegrationContractSha256')
    if authority.get('status')!=READY_STATUS or not isinstance(contract,str) or not re.fullmatch('[0-9a-f]{64}',contract) or contract=='0'*64:
        raise ValueError('The final Root integration contract is not reviewed; draft full build must wait')
    if authority.get('sourceSelection')!='candidate-foxy-v6' or authority.get('ownerCodeSeal',{}).get('sha256')!=plan['ownerSealSha256'] or plan['ownerSealSha256']!=OWNER_CODE_SEAL:
        raise ValueError('Source authority differs from exact sealed competition V6; withdrawn V3 cannot become build-ready')
    if plan['providerVersion'].startswith('PENDING-') or authority.get('providerVersion')!=plan['providerVersion']:
        raise ValueError('Actual provider version has not been bound by Root review')
    if authority.get('artworkScope')!=ARTWORK_SCOPE or authority.get('noExtraArtworkApprovalBlock') is not True or authority.get('published') is not False:
        raise ValueError('Only the Root-reviewed unpublished V6 competition/category candidate is accepted')
    return authority

def read(candidate,plan,input_manifest):
    path=Path(candidate)/NAME;raw=path.read_bytes()
    if input_manifest.get(NAME)!=hashlib.sha256(raw).hexdigest():raise ValueError('Root source/art authority sidecar must be pinned in candidate inputs')
    return validate(plan,json.loads(raw))
