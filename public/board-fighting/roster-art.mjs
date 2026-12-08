// The existing sprite module owns manifests, sheets and cut-ins. Only menu
// illustrations are deferred. Never substitute an image for another fighter.
const menuKeys = new Set(['face','art','portrait']);
const commonMenuKeys = new Set(['profileIcons','wanted']);
const deferred = (id,key) => id === 'common' ? commonMenuKeys.has(key) : menuKeys.has(key);
export const spritePath = 'assets/sprites-DmqNRs57.js';
export const spriteSha = '9773ee260c5e1dc4d4afbb9bb066ab133b51f8ed8180275a47494cf60173ff14';
const verifiedBootPacks = Object.freeze({
  'one-piexel-848d-7cc20484d6f219cc':'2ca34bdf09286d59930ef831def645ea05d9a13c75c4307ad86567739fbac731',
  'one-piexel-848d-694696f300817447':'585553131a62a8dc3654531479fca0c1e7fe68b1a8b46e436e134791e90b3e60',
  'one-piexel-848d-bb205d4e8450fd64':'09cad6fecbcbf5270a8a919737179d5a32a759e85f64b64940a18170ab41ff0a',
  'one-piexel-848d-5c0f360f10a83772':'e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7',
  'one-piexel-848d-25f23d4e96471a19':'0596df5bf8b227d360890dc2fbed50858db9d6484f3d57c13d2f0837cf102221',
  'one-piexel-848d-829f510252426c9f':'a38fd239bde56c9c223fcba4a6c7a917d4b039ffe7d7eb1c493883537c566f8a',
  'one-piexel-848d-2545b83a4795923a':'e29abbf73269332e52734bb956d79ebbb2f9ba415fc5a5bf212946721d49c2f1'
});

export function supportsVerifiedHostedBoot(manifest,resources) {
  const expected=verifiedBootPacks[manifest?.selfHost?.pack];
  if(!expected)return false;
  const entry=resources.files.get('assets/index-DjZZLM9Z.js'),sprite=resources.files.get(spritePath);
  if(manifest.selfHost.manifestSha256!==expected||entry?.sha256!=='848da602217fcf3637b7ee72ee34b17626348e85a9f362a50145cb605b5609fa'||entry.bytes!==133031||sprite?.sha256!==spriteSha||sprite.bytes!==22198)
    throw Error('格鬥開場來源版本不符。');
  return true;
}

// Generated only from the original atlas/PNG pixel and color-metadata proof.
// Seven PNGs with ICC/gamma differences deliberately retain the atlas path.
const verifiedIndividualPngs = Object.freeze({"sprites/profile-icons.png":{"sha256":"53c979bd3f6015da5b238a27ea7c149450a437414bd49db7c357b19e47bafd54","bytes":259299},"sprites/usopp-art.png":{"sha256":"426e4e1a7bb483cfb7913c0b0e95605561a6b55134a724d6ddf641a53ca58617","bytes":150642},"sprites/kaku-art.png":{"sha256":"67d5000484ff2bb4db8ca89fc52e91ae928cf10b82b1f90941fd6bb588544a70","bytes":12138},"sprites/shiki-art.png":{"sha256":"fe42c5b0ce6d797deba9fb3c9050ecdac99019d7a623b9fed7a7a1021f821c22","bytes":17767},"sprites/mihawk-art.png":{"sha256":"ad1b2f922fe5cfcfc2efab98380011b15aff10e1e63d1ec734466a1a16e67a2d","bytes":10523},"sprites/brook-art.png":{"sha256":"11fd9d56102ccac81ec194e44fff03c1c4db3354be974cbe4c6b46c8887137bb","bytes":14023},"sprites/hody-art.png":{"sha256":"226fbd54910249d5c301c3b28d975894f330c4e0270005cdbd96a61fae46d87b","bytes":14294},"sprites/usopp-portrait.png":{"sha256":"12b1e25052169a427baaf56ab21f017f8bc0b983ecb192f76b74c3c7c1b18300","bytes":20560},"sprites/ivankov-art.png":{"sha256":"52e594fe32dba82b36faf36056346a2b96f482e8f8860d4d092d181a49fbc380","bytes":12330},"sprites/coby-art.png":{"sha256":"7d4ac560410045c15218af34ed210bf4c0d0444f0192ddfe34e75bbdbf3a20be","bytes":11415},"sprites/lucci-art.png":{"sha256":"7fe06de957f3c6f36b2a6e0eef67735521a33180f0589658d827db00be052b77","bytes":7203},"sprites/drake-art.png":{"sha256":"d7ccd328baa964fa49e38e29fe42514b4fe6c26d57b0e1ebf8a81e94fb3dccb8","bytes":13207},"sprites/sanji-art.png":{"sha256":"6ec05827e82d4fcb54539eaaba84fa78970503e798ec32fa2434078b70e7395f","bytes":8499},"sprites/law-art.png":{"sha256":"1b54c25376da9c130ab89165dabd9d3075ba740a523c5726d007be5748b4393f","bytes":13365},"sprites/vivi-art.png":{"sha256":"cf3cfae5129d881566cdf91a5def1e17ea1f3c7260cc88dd979f96f55b822edb","bytes":10292},"sprites/vanderdecken-art.png":{"sha256":"df6cb5aaf772df7128ede4f438dea2268a7194c20cacd309b6f1fcbf1fa92a96","bytes":16403},"sprites/doflamingo-art.png":{"sha256":"6f1149e0606ed5f3ebd4e347ad0fa4b9fac77932ee532909d0ff475d0fca492d","bytes":21369},"sprites/marco-art.png":{"sha256":"e9d94c00a86519c0c233b5ebaa1674632cd6b6bec4564919cac6d7245eec3408","bytes":8746},"sprites/zoro-art.png":{"sha256":"8ddee164ff2c68c972ffde48ace40eb308d48865b4208d569ca3081e93e47f96","bytes":9280},"sprites/caribou-art.png":{"sha256":"6196dfa7c075127fa63c0936752e76a772318d805a39adcbc44a9c955eb805a6","bytes":15217},"sprites/ace-art.png":{"sha256":"303390331c34c359dcb269071ef389d463c586b7f581c60892ee53c355c803f2","bytes":8548},"sprites/nami-art.png":{"sha256":"e425d439193983a784b6a1362c17d2459e15fb96b0a9f778e474da1d7638a73f","bytes":6887},"sprites/robin-art.png":{"sha256":"127912fb9c5ec292de281ea13ab5708fd83855ab020a26d493aaa16f2005e675","bytes":12995},"sprites/crocodile-art.png":{"sha256":"ca1ab6b0a9537473d010c015d0a14d66f8e327eea362b260d36f469edff9f0ff","bytes":8224},"sprites/wapol-art.png":{"sha256":"8324a211eb75777818b857a706102eb684bdd2ffe48b80ed59137f8e0efd3ccc","bytes":21534},"sprites/enel-art.png":{"sha256":"81dfc702a1c711d98f822acb0e6f6bf241d91c32b65cab27d46b61c4fbde517f","bytes":9656},"sprites/kid-art.png":{"sha256":"0c8abee217a7862750ace8b5b464e24b1063b41a0ffa0135a4062105240c7927","bytes":13230},"sprites/hancock-art.png":{"sha256":"b7ec19d53d7534083ced4d358f90771ed1f1396a4ac812947e18bbc449569070","bytes":7750},"sprites/buggy-art.png":{"sha256":"0cc9c38c203d058807c8409e0e2ace659f43a7fe4e93742e58834c17461e7acc","bytes":12067},"sprites/luffy-art.png":{"sha256":"89e0593b556ae87750141ae748fddd7485bef214895b6c993e561a0dba5bedff","bytes":8035},"sprites/shanks-art.png":{"sha256":"9077af6b1fcefad7e733542acbadaa221b54f4c0f8c744a22e17c30266d1bbf4","bytes":10188},"sprites/smoker-art.png":{"sha256":"ebe1a4fbbe26072daf4eecf3a9e1bd14418ffda15a20324867d3d9347f8bc794","bytes":12378},"sprites/blackbeard-art.png":{"sha256":"ef65d9e8b7ce780236b19fef6b459cc4e1d843ca4531973f4b815de03d43f2ed","bytes":10973},"sprites/franky-art.png":{"sha256":"6b1c7c1a213dd358089707a3d698ae02e585144a5a5c5950a3f78c7550b2cb12","bytes":19495},"sprites/kizaru-art.png":{"sha256":"4fc952b0954485b8e682aab4d9e46d85bfe6d91f879c545911a9f1c29c9518c3","bytes":11455},"sprites/chopper-art.png":{"sha256":"4af7f7dfd7678923643b347d2aa098e147dbedf05ae1809ee3e75e39ce22a679","bytes":6339},"sprites/akainu-art.png":{"sha256":"e762fdec37ed4e305854166285f29567d3f9584e6588ccb546f4127d262560d6","bytes":10550},"sprites/aokiji-art.png":{"sha256":"a84d4528902b67715c9c1100f5dbc8403fd68279b76f243b030469d4472c0802","bytes":8473},"sprites/jinbei-art.png":{"sha256":"9c74f58730bd9efe5dddd649a96d397847ab8e2d74eff3a209a24e39c729b2e3","bytes":13271},"sprites/whitebeard-art.png":{"sha256":"ef99f855f7ea280a7bcd85192f6682afbf63c684f5051484d7fedfaa1755f8c1","bytes":11838},"sprites/kuma-art.png":{"sha256":"8be62933c5c6880059d27770e389770f27461d7eeb6f73a1bd18f523e597e3b1","bytes":5084},"sprites/magellan-art.png":{"sha256":"edf5c37e84af2e31bb323f7fe0695003de76ce3c0c052f6a4c8f979ab271a2c7","bytes":6621},"sprites/wanted.png":{"sha256":"f49202b2e51f0150d6ae6dbb54ee41d37d09c0ebaf6105725104002bdac3f6c1","bytes":2334},"sprites/tashigi-art.png":{"sha256":"2ba9e15e97a4efe8cbf9b35942d6b4af222f4a8be90b9c1bcb9e46c10cca3c57","bytes":15309},"sprites/common.png":{"sha256":"47d3ee49f69bacf35e036d2a7f99cc3e7d160fba8e25e2adcda4d7ad82e6ee90","bytes":13040},"sprites/kaku-portrait.png":{"sha256":"973a8be800aeb20a61fc3e85fd759dfc65106d54d431a82ca181aa1b705cd5ce","bytes":4819},"sprites/brook-portrait.png":{"sha256":"700bddcd1d209034716ffdecfe663939225b8c47c3aa7e9badfa1965cee272e9","bytes":3447},"sprites/caribou-portrait.png":{"sha256":"7c241b57975061aab84e2089c23bf28a44f75717c9b63f61583053d2fa195699","bytes":3948},"sprites/drake-portrait.png":{"sha256":"2d5872700c42b24d022c853f701eb544134d0bd2c77d023ba9b6b107ae5b2851","bytes":3124},"sprites/hody-portrait.png":{"sha256":"5954306e97665b28e2cd1fef2f2c4411929a56923960dbbebf17e08482109a9e","bytes":3434},"sprites/perona-portrait.png":{"sha256":"4630554dc3e352bdb7967de567065d5fc76cc26a7886b54d055782545ce9e6c4","bytes":3937},"sprites/vanderdecken-portrait.png":{"sha256":"bd909ce5c50c9379a1a83f426c479481e544dca2eab5e5efe9cb877191214f82","bytes":2876},"sprites/vivi-portrait.png":{"sha256":"84bc8ff0b59f77925c0bd5eff0ee122b28afaf0ff95c355bea5f1637232a9bc2","bytes":3460},"sprites/wapol-portrait.png":{"sha256":"3dee3d4e66df8d98c4dc524381cd0767e97a1d8c0f0471ab892db7935f86a518","bytes":3480},"sprites/mr1-art.png":{"sha256":"d0d3660d30c789b79af0fdea0f118bcccfebf19bb00b082a3ba522c5868c681a","bytes":2925},"sprites/aokiji-portrait.png":{"sha256":"7046f035220b435fe41a70686b8a6c12e4c1ab4f4fa8c7efbbec86f8b97592e7","bytes":3125},"sprites/ace-portrait.png":{"sha256":"b2ddb9900e3011c80acaa2fe5cedd95749393c415eae1a027296d77ff78abd34","bytes":2722},"sprites/akainu-portrait.png":{"sha256":"22e71ed25dd76f5d1facc074148858a771573e3e3030d4f49adbef87c9f7ba68","bytes":2870},"sprites/chopper-portrait.png":{"sha256":"97b1ab3453747985155ee544633f1cd17665cdf81319b95be70c2b4bde5618f2","bytes":3031},"sprites/crocodile-portrait.png":{"sha256":"376f2682aaba0f7e6fe299a5978c41770fb20d4c734c76258b06fdb2b9c08819","bytes":3332},"sprites/kizaru-portrait.png":{"sha256":"334d302a4135947fa824839c6e05e2a4aadca7511b72cfe777c21161fe903afb","bytes":3852},"sprites/luffy-portrait.png":{"sha256":"cf5c8acea5bd6bdd9df8c962c69004f8641137459439df2c9b442993865c6abc","bytes":2938},"sprites/mihawk-portrait.png":{"sha256":"0bdaa5d56cab091ec4783f38490acf57efbe51fa956cffd5124693fd08d8aa66","bytes":5443},"sprites/shanks-portrait.png":{"sha256":"7924d621b1d54f826786496f7b70adcd2a7a1776eed9bdff0e0c0dab9b777538","bytes":3347},"sprites/zoro-portrait.png":{"sha256":"0af390fcaa5e968542ecc55185b3227319619e6fade227dac6c778189820ba24","bytes":5783},"sprites/garp-portrait.png":{"sha256":"1a2416eaa6f08dd71b5884b7fea113db2271e44870fb55e71a46a1e71911b754","bytes":13384},"sprites/jinbei-portrait.png":{"sha256":"dd1759b8090230ac7f4f764c4774ca373addfcee0edf954f88ff7a9f1aa4c0e4","bytes":3919},"sprites/marco-portrait.png":{"sha256":"144c3f38459e525b204ead157836f60303d8d26bfec05993b2ac9bb699c3287d","bytes":2840},"sprites/blackbeard-portrait.png":{"sha256":"e586703e62126e3937ea49246b79603fa3e3f38fe038a3b199778ff1063e5bb1","bytes":3327},"sprites/buggy-portrait.png":{"sha256":"10677f6c3a72625447f9e15816a6b80815c0c2bf16103a7e8c1d215160308cf9","bytes":3673},"sprites/coby-portrait.png":{"sha256":"3e49fca7e9a50e431f1b4989a079c7851d27a4eb70712644cf1327ddafa01152","bytes":3167},"sprites/hancock-portrait.png":{"sha256":"7c22cb5ea5942305deeaa59e602af368f32cd3b9fb2f9a6f761a4265defef844","bytes":2856},"sprites/kid-portrait.png":{"sha256":"4c1641b1225910ffcd142251643a01889172aad52e6296c41fc6606ca9449a72","bytes":3386},"sprites/kuma-portrait.png":{"sha256":"00c87dc6a7ed9a450b6b17d77b183e9aa13426011a099637c0d45b70e1510a76","bytes":3080},"sprites/law-portrait.png":{"sha256":"8b537b5638186e0411922ec6b367a54d10abb789eebb396cc0ca38adc01b56ca","bytes":3301},"sprites/robin-portrait.png":{"sha256":"4c056ec2beed2a4b2ec6e005fb7600af9f2e2bb727ee53793e113db1fa29f3cb","bytes":3192},"sprites/shiki-portrait.png":{"sha256":"f9c4670a3a0163e88d9921a4f97125e46113fdf92f98c6a672914f26b947de26","bytes":3763},"sprites/smoker-portrait.png":{"sha256":"c68a2dec907b11df3f718b5e57fce6989ff14af59d7b6b6fac46b3b191243e40","bytes":3367},"sprites/magellan-portrait.png":{"sha256":"56b59a112b47fb36250487ce6a31eaff8a37dd752f6fd32bb4a06e7a56eff8a1","bytes":3360},"sprites/doflamingo-portrait.png":{"sha256":"77fe5143f77aec67012f08133900aa073a3e4281e95cce91f8bcf208b4b18152","bytes":3639},"sprites/ivankov-portrait.png":{"sha256":"351febdd94bc97d3d5884749976f725f4d343c74cb18076ebb3a9508c160b2f2","bytes":3915},"sprites/nami-portrait.png":{"sha256":"15b85e6992b1850d06d5af69d46ccd6551918aa8bdf0441313b198f45486d503","bytes":4097},"sprites/sanji-portrait.png":{"sha256":"b6481463abb8247c11a3d84625383ebda0182b2b18a448f3ea7047b7e74d4e4c","bytes":2839},"sprites/enel-portrait.png":{"sha256":"f2bb7d788f467b9f67698c7f12d83ea87c369d545a23f56c17c10fbe8974806f","bytes":3134},"sprites/lucci-portrait.png":{"sha256":"643ade3a3b77daa4c39af1027e29a0c956f3e360a51d6390061ad0c703b77c79","bytes":1603},"sprites/whitebeard-portrait.png":{"sha256":"0d654c67f8ae8b73ff9aa303ac2597f51425422bc815dd0b8e68a370a5606969","bytes":2542},"sprites/franky-portrait.png":{"sha256":"e6912258498d2c5f74e463727b0ea68a465d7ad408cbed5cd7c771aa0d9e792a","bytes":3622},"sprites/kaido-portrait.png":{"sha256":"14543d0428f4737d1812603afd89f26ebc93e189be8498a14e78df1b25bb1fc3","bytes":3509},"sprites/katakuri-portrait.png":{"sha256":"d2c54020b1f85add80766641240fd34e6a6e90da0dda7861446ed6131fbf15f1","bytes":3654},"sprites/killer-portrait.png":{"sha256":"9ffdbab31b0137dcab8f2e878d40ecf6da66a4a8bacca2475d182ad982fe6988","bytes":3430},"sprites/kuro-portrait.png":{"sha256":"eb69da33277d2e4f9e540c594644cb59569e57ef139a05a974b0c70a0f9be9e5","bytes":3408},"sprites/morgan-portrait.png":{"sha256":"251a3ad677ac746af9926a86b81ad9f47e1239d58e1d962ad777fd4dd1594bf0","bytes":3613},"sprites/foxy-portrait.png":{"sha256":"e86192c8581b4f291feff2fbb01fc8d97e35cd848977b9c808b59dbd046c2e5b","bytes":3463},"sprites/tashigi-portrait.png":{"sha256":"7e7a4bc936269c464b58d264efd198d9b54046b8e1abbfdd87a7347239b8a9bf","bytes":2996},"sprites/roger-portrait.png":{"sha256":"f9fe4f040876c363043db8491b648af5983a5c108133825593384b0659fbb33d","bytes":3658},"sprites/mr1-portrait.png":{"sha256":"e901721eba57f98d6fd3b5446c360ec2688ec04f2f9c7139c19dd0d4864bb520","bytes":1780},"sprites/mr2-portrait.png":{"sha256":"d41bae9cd2bf52268325220fb0630cd445ac1f9a9ab2e70d07d7b3fa5fc1de9a","bytes":1856},"sprites/tashigi-face.png":{"sha256":"dc6d3b3f210627899beb7bc0d86ea2c43264c267ca1376702618e4f34bac7ee8","bytes":1436},"sprites/arlong-portrait.png":{"sha256":"d8c48f2470de04b45705ea4a2f2b48c5c6ffb65789ea9986dc2ef767757ff451","bytes":1862},"sprites/enel-face.png":{"sha256":"b90db7f7123e843583936879e2e9e9c7c2d85d7b8b6dc46f04f634704100b9ef","bytes":985},"sprites/mr2-face.png":{"sha256":"fac11deb7b845a58bdcbdc8e0eb60fae39fa7aca15e06b00ac080830e1727a2c","bytes":921},"sprites/marco-face.png":{"sha256":"05acbec1e77d4ae09a937eaa49f80e5f4a01e0992ed06e77a0e9329cf6b0b106","bytes":919},"sprites/arlong-face.png":{"sha256":"39fc5b704f30cbc43d2a5fe227d1059151102cf92cc6198a86fe7dc6dabf6d32","bytes":1404},"sprites/roger-face.png":{"sha256":"bf19b6d45c7ea20dd2262b4110cfc6132aa244dd77be6186ecc27192ef14887c","bytes":1048},"sprites/mr1-face.png":{"sha256":"a1d45a48ec10c936ff89227fb8e9add88bdf43adb9928a9c8e269a177cea538f","bytes":640},"sprites/jinbei-face.png":{"sha256":"24fd1e183fdcae8c5d4b12e9500106c42a140e170da90791ac87c46476cf647e","bytes":1211},"sprites/law-face.png":{"sha256":"b74932c065cac242287728630362b882203a0f6daee36c4ae4629c7638c588b4","bytes":940},"sprites/coby-face.png":{"sha256":"5c643caf9955a495282bd79c07947d462b7270914f914b7b265b0b4804dadf70","bytes":837},"sprites/kizaru-face.png":{"sha256":"aa90f61fa49a32270f24e7a67d18a714020b9a7532e104ca0f80c2d176939ea8","bytes":828},"sprites/mihawk-face.png":{"sha256":"e529c07cdd79b2f979f34f60cd9b3a9957ac6a787f7314da398ae89e851b14ce","bytes":3443},"sprites/ace-face.png":{"sha256":"f1d9c4b43a45fd7b280506fa820621f090e65a73efff190a56290c8f54c9834e","bytes":852},"sprites/akainu-face.png":{"sha256":"cdb25e55eefe14f4ebbadbe7d61cda6f47c935654f00eec26fef1be87fc341b4","bytes":990},"sprites/aokiji-face.png":{"sha256":"2045170fd0891b1eb3fd96dba4f8b8798f9fd52935f84abd0e751cf3d467bbef","bytes":873},"sprites/blackbeard-face.png":{"sha256":"018fd87347e328d7f66e622653e4d4733592887decde845cfe892ca0afc40e73","bytes":1038},"sprites/brook-face.png":{"sha256":"1561c94531506c634cf486a58e79f7104fb9f7103a25858fc0e73d7c5d2c16a4","bytes":756},"sprites/buggy-face.png":{"sha256":"12920eb296daa4d316fb8bf19f1c5bc085792416077d107086d2a82aec100f91","bytes":1026},"sprites/caribou-face.png":{"sha256":"58f5b6bfa09730a4d71bd196c8afeae5972d3207d823f7cc7d6568e94ed82660","bytes":1073},"sprites/crocodile-face.png":{"sha256":"5507e388c17aa853b7d2ad43cd75172e29179425b6347102bcc80d9d6dc0f508","bytes":913},"sprites/doflamingo-face.png":{"sha256":"4b53cbde55b9f9e24c4dd24f78413bad4c21d4e811ff90ffbd0d5da9741f8361","bytes":946},"sprites/drake-face.png":{"sha256":"60e43e1353b26d84dc00de3016ae83005e0ae126a1de0d9a8f5906b1de49f584","bytes":890},"sprites/foxy-face.png":{"sha256":"2c49b0f900e5b88d95bb0204666bb7107220378377c81a5f40b7dc481f5f3a59","bytes":957},"sprites/hancock-face.png":{"sha256":"1e0da0525a7ee06727baa3805d3073f62c07ff4e205aa7f724a0e6da21b9bc8c","bytes":833},"sprites/hody-face.png":{"sha256":"05e0f930ba156ed033173e841a21eab35b0d679c80d2e416890a26676cf54b76","bytes":864},"sprites/kaku-face.png":{"sha256":"4117047a6de95b868ebd832c6e804475e3729fed53f1245fa099ad224f161e0f","bytes":682},"sprites/katakuri-face.png":{"sha256":"5b1b3c4d14a26439af20887f1a7ba443a45c8c7577087486f1b49878d01a33de","bytes":952},"sprites/killer-face.png":{"sha256":"d5b01cac50118e39f67ae2fd7b943b1140ae5ccccaa5f8643f8b323cb755cde5","bytes":903},"sprites/kuro-face.png":{"sha256":"75f4060a67bf5181ea25e732ea3e1d83290e4374a0019fd62795d7ad7e0900b9","bytes":1005},"sprites/luffy-face.png":{"sha256":"30a5859ade24d08cbcdda8704f6d4f76aaea386c8085403a3d96645b161dca0a","bytes":1043},"sprites/morgan-face.png":{"sha256":"91ba6bf7f98dc97678cee65bbcd63320d1295eab89adfbc29ea4bef6794a2e13","bytes":997},"sprites/perona-face.png":{"sha256":"7118691e587b25ed4fb8e536bb6ec4827bd3e0cc6025736d15d0dd1bca1a0d97","bytes":883},"sprites/robin-face.png":{"sha256":"f1895a19a236c3a03c89de0f3f02175a807ddc62f95f5eecfd706f5ff0266cd1","bytes":783},"sprites/shanks-face.png":{"sha256":"15a4dc6ee36f4b4485ea28e3235875fe8143a39de6e6aabd233b4694add442f7","bytes":1039},"sprites/vanderdecken-face.png":{"sha256":"1a4f8d2b3f9220562564877572f69cb7cf13ee9881ee91f55ab9698288e04344","bytes":766},"sprites/vivi-face.png":{"sha256":"149258c0d83adced6fe627af1eb828053f98be51f870cce5146bf6a96ed61033","bytes":976},"sprites/wapol-face.png":{"sha256":"0b086d28ebe535dca8bc8cb5a8007a0fbc5608e6b46299ef85e383a7a18af986","bytes":923},"sprites/whitebeard-face.png":{"sha256":"eef96dab0c4fbba3239e35da59ad03e44b381de7c4160fda4410500bcff362f2","bytes":953},"sprites/zoro-face.png":{"sha256":"a4d3ae1ac4971751c7fb5b2f73dc0fbaefcefe077be25882b7d85bc2723e34a4","bytes":3494},"sprites/magellan-face.png":{"sha256":"e56f27eda9dfc18e26dc40178659fb02c03f8ddcacf268ae885b07aad5805bac","bytes":951},"sprites/ivankov-face.png":{"sha256":"44a3bb97d2b6d4d2eee303c944bb3fba18299da07b5af2439bd030a4bf8cf1ef","bytes":997},"sprites/garp-face.png":{"sha256":"4a46dbcc967f0e8472d2f91278f4fb049b6a2c12ab82ebdc3956d56e671dbbb1","bytes":2099},"sprites/kuma-face.png":{"sha256":"329bc98f56681c76ceacaa693cb3350ac13d420fc54b9e9017241aaf1b30befa","bytes":959},"sprites/sanji-face.png":{"sha256":"8db7c69c417017c526db88621575c4d2dc2671b5e1968f0824668fe15fb68470","bytes":817},"sprites/shiki-face.png":{"sha256":"4015920c38d95db668c515d9a5ed7f4e5d081a94f139f88cbfadc740305838b5","bytes":1053},"sprites/nami-face.png":{"sha256":"c9e0402517c3ad421f7f5653bba7ba3ae7e27830b80bc714c140be3c25bc0454","bytes":851},"sprites/chopper-face.png":{"sha256":"afc8d49b172be9f2bf943bcca1b049cfcf667c5befa350f8a2622e072de58f80","bytes":796},"sprites/kid-face.png":{"sha256":"787933308a418da32d7ade68509190ca1c3092d8a6ea68ea1e536d1ea261ed54","bytes":839},"sprites/smoker-face.png":{"sha256":"c2c766cdd5cbe7023a4a6e1d812b44c64ae8caaca9e394d59b1fab21039f2ca9","bytes":850},"sprites/usopp-face.png":{"sha256":"287111b68568a23b5a5b5cd4591199eaa17daf536e9b7cc49566ae7b9fa2806a","bytes":625},"sprites/lucci-face.png":{"sha256":"3183bafd960b18a92d50580db8a4dce49fa139e71d9dbabba0d45d69166ac692","bytes":463},"sprites/kaido-face.png":{"sha256":"6e10cb9056c4a40086b102331c5b1062e42ac3fa8001c858ee15727356c00e2a","bytes":922},"sprites/franky-face.png":{"sha256":"313498433e36dfac105e15ad6bb84007c88d6502880c241025480d3ef29d871b","bytes":701}});

export function individualPngPaths(resources) {
  return Object.entries(verifiedIndividualPngs).filter(([name,pin])=>{
    const file=resources.files.get(name);
    return file?.sha256===pin.sha256&&file.bytes===pin.bytes&&file.contentType==='image/png';
  }).map(([name])=>name);
}

// A hit flash needs only the visible animation frame. Reuse one surface for
// both fighters so temporary pixel storage does not grow with sheet size or colors.
function createFrameTint(signal) {
  let surface, context, retryAfter = 0;
  function release() {
    if (surface) { surface.width = 0; surface.height = 0; }
    surface = context = undefined;
  }
  signal.addEventListener('abort', release, {once:true});
  return function drawTint(target, image, color, sx, sy, w, h, dx, dy, opaque) {
    function plainFrame() {
      if (opaque) target.drawImage(image,sx,sy,w,h,dx,dy,w,h);
    }
    if (signal.aborted || Date.now() < retryAfter) return plainFrame();
    if (!surface) {
      surface = document.createElement('canvas');
      surface.width = w; surface.height = h;
      context = surface.getContext('2d');
    }
    if (!context || context.isContextLost?.()) {
      retryAfter = Date.now() + 2000;
      release();
      return plainFrame();
    }
    if (surface.width < w) surface.width = w;
    if (surface.height < h) surface.height = h;
    context.globalCompositeOperation = 'source-over';
    context.clearRect(0,0,surface.width,surface.height);
    context.drawImage(image,sx,sy,w,h,0,0,w,h);
    context.globalCompositeOperation = 'source-in';
    context.fillStyle = color || '#000';
    context.fillRect(0,0,w,h);
    target.drawImage(surface,0,0,w,h,dx,dy,w,h);
  };
}

export function createRosterArt(signal) {
  const requests = new WeakMap();
  const queue = [];
  let loading = 0;
  let covered = false;

  function clearPending() {
    for (const {states,key} of queue) states.delete(key);
    queue.length = 0;
  }

  function drain() {
    while (!signal.aborted && loading < 4 && queue.length) {
      const {record,key,src,load,states} = queue.shift();
      loading++;
      Promise.resolve().then(() => load(src)).then(image => {
        if (!signal.aborted) record.images[key] = image;
        states.delete(key);
      }, () => states.set(key,Date.now()+5000)).finally(() => {
        loading--;
        drain();
      });
    }
  }

  signal.addEventListener('abort',clearPending,{once:true});
  return {
    shouldDefer: deferred,
    drawTint: createFrameTint(signal),
    // The HTML practice picker supplies its own visible cards. Its underlying
    // canvas scene can keep ticking without fetching the hidden roster.
    setCovered(value) {
      covered = value;
      if (covered) clearPending();
    },
    get(record,key,load) {
      const current = record?.images[key];
      if (current || !record || signal.aborted || covered || !deferred(record.manifest.id,key)) return current;
      const src = record.manifest.images?.[key]?.src;
      if (!src) return;
      let states = requests.get(record);
      if (!states) {
        states = new Map();
        requests.set(record,states);
      }
      if ((states.get(key) || 0) > Date.now()) return;
      states.set(key,Infinity);
      queue.push({record,key,src,load,states});
      drain();
    }
  };
}

// The caller has verified this module against the immutable pack manifest.
// Keep the original loader for every image request and its atlas subrects.
export function patchRosterArtModule(source, resources, moduleUrl, directCommon = false) {
  function replaceOne(before,after) {
    const pos=source.indexOf(before);
    if (pos<0 || source.indexOf(before,pos+before.length)>=0) throw Error('格鬥角色圖片載入器版本不符。');
    source=source.slice(0,pos)+after+source.slice(pos+before.length);
  }
  replaceOne('e.drawImage(_e(u,s.tint),d,f,p,m,-h,-g,p,m)',
    'globalThis.__PO_ONE_PIEXEL__.rosterArt.drawTint(e,u.image,se[s.tint],d,f,p,m,-h,-g,v)');
  // Alternate colors are optional when the browser declines the palette surface.
  replaceOne('getContext(`2d`,{willReadFrequently:!0});r.drawImage(e,0,0)',
    'getContext(`2d`,{willReadFrequently:!0});if(!r||r.isContextLost?.()){n.width=n.height=0;return e}r.drawImage(e,0,0)');
  if (directCommon) {
    // Use only manifest-pinned originals whose dimensions, alpha, visible RGB
    // and native canvas colors match the corresponding original atlas crop.
    const direct=individualPngPaths(resources);
    replaceOne('function A(e){let n=O,',
      'function A(e){if('+JSON.stringify(direct)+'.includes(e))return D(t(e));let n=O,');
  }
  replaceOne('Object.entries(e.images??{}).filter(([e])=>!j.has(e))',
    'Object.entries(e.images??{}).filter(([key])=>!j.has(key)&&!globalThis.__PO_ONE_PIEXEL__.rosterArt.shouldDefer(e.id,key))');
  replaceOne('return T.get(e)?.images[t]', 'return globalThis.__PO_ONE_PIEXEL__.rosterArt.get(T.get(e),t,A)');
  return source.replace(/from"([.][/][^"]+[.]js)"/g, (all, specifier) => {
    const {file,url} = resources.resolve(new URL(specifier,moduleUrl).href);
    if (!file.path.endsWith('.js')) throw Error('格鬥角色圖片模組路徑不符。');
    return 'from'+JSON.stringify(url);
  });
}

export function useVerifiedImports(source, resources, moduleUrl) {
  // The entire JS graph has already passed byte length and SHA verification.
  // A modulepreload link still fetches the physical URL despite the import map.
  // Suppress that list only when every dependency is a verified JS module.
  source = source.replace(/^const __vite__mapDeps=.*?m\.f=(\[[^\]]*\]).*?=>i\.map\(i=>d\[i\]\);/, (helper, list) => {
    const paths = JSON.parse(list);
    if (!paths.every(path => resources.files.has(path) && path.endsWith('.js'))) return helper;
    return 'const __vite__mapDeps=()=>[];';
  });
  return source.replace(/(["'`])(\.\/[A-Za-z0-9_.-]+\.js)\1/g, (_,quote,specifier) => {
    const target = resources.resolve(new URL(specifier,moduleUrl).href);
    if (!target.file.path.endsWith('.js')) throw Error('格鬥模組路徑不符。');
    return quote+target.url+quote;
  });
}

export function skipTitleDemo(source) {
  // The enclosing game owns the first scene. The standalone title otherwise
  // starts a second stage and downloads an unrelated pair of fighters.
  const jobs = 'let m=d(),h=e=>e.catch(e=>console.warn(e)),g=[a(),...e.map(e=>h(i(e.manifest,{sheet:!1}).then(()=>m.includes(e.id)?o(e.id,{urgent:!0,cutins:!1}).catch(()=>{}):void 0))),h(s(f))]';
  const title = 'y.go(n(y,new r(y)),!0),y.start(),s(u.mainMenu).catch(()=>{})';
  for (const anchor of [jobs,title]) {
    if (source.split(anchor).length !== 2) throw Error('格鬥開場版本不符。');
  }
  return source.replace(jobs,'let g=[a(),...e.map(e=>i(e.manifest,{sheet:!1}))]')
    .replace(title,'y.start()');
}
