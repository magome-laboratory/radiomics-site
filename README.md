# Radiomics大全 — レディオミクス（ラジオミクス）をインタラクティブに学ぶ

**English version: [Radiomics Decoded](https://magome-laboratory.github.io/radiomics-site/en/)** — learn 172 radiomics features by changing images in your browser. Look up any PyRadiomics column name in the [features list](https://magome-laboratory.github.io/radiomics-site/en/features.html). Made by Magome Laboratory, Komazawa University. CC BY 4.0.

> **▶ サイトはこちら: https://magome-laboratory.github.io/radiomics-site/**
> （GitHub Pages で公開。リポジトリのファイルを直接開くのではなく、上のリンクからご覧ください）

**Radiomics大全**は、医用画像（CT・MRI・PET）から計算する **Radiomics（レディオミクス／ラジオミクス）** の特徴量を、
**合成画像を動かしながら学べる**無料教材です（日本語版と英語版があります）。
[IBSI](https://theibsi.github.io/)（Image Biomarker Standardisation Initiative）の定義にもとづく **11グループ・172特徴量** を、定義式と図解つきで解説しています。

駒澤大学 医療健康科学部 [馬込研究室](https://magome.wixsite.com/laboratory) が教育目的で作成・公開しています。

## コンテンツ

| ページ | 内容 |
|---|---|
| [特徴量一覧（PyRadiomics対応表）](https://magome-laboratory.github.io/radiomics-site/radiomics_features.html) | PyRadiomicsの列名・IBSI名・日本語名から意味を検索 |
| [計算の検証](https://magome-laboratory.github.io/radiomics-site/ibsi_verification.html) | IBSI参照値との照合結果（ブラウザ内で実行） |
| [Radiomics入門](https://magome-laboratory.github.io/radiomics-site/radiomics_basics.html) | Radiomicsとは何か・歴史・ワークフロー・応用・限界・始め方 |
| [形状（Morphology）](https://magome-laboratory.github.io/radiomics-site/radiomics_shape.html) | 体積・表面積・球形度など 29特徴量（回転3Dデモ） |
| [強度統計・局所強度](https://magome-laboratory.github.io/radiomics-site/radiomics_intensity_stats.html) | 平均・分散・歪度・尖度など 18+2特徴量 |
| [強度ヒストグラム・IVH](https://magome-laboratory.github.io/radiomics-site/radiomics_ih.html) | エントロピー・一様性など 23+5特徴量 |
| [GLCM 共起行列](https://magome-laboratory.github.io/radiomics-site/radiomics_glcm.html) | コントラスト・相関など 25特徴量 |
| [GLRLM ランレングス](https://magome-laboratory.github.io/radiomics-site/radiomics_glrlm.html) | ラン長に基づく 16特徴量 |
| [GLSZM サイズゾーン](https://magome-laboratory.github.io/radiomics-site/radiomics_glszm.html) | ゾーンサイズに基づく 16特徴量 |
| [GLDZM 距離ゾーン](https://magome-laboratory.github.io/radiomics-site/radiomics_gldzm.html) | 境界距離に基づく 16特徴量 |
| [NGTDM 近傍グレートーン差分](https://magome-laboratory.github.io/radiomics-site/radiomics_ngtdm.html) | 粗さ・複雑さなど 5特徴量 |
| [NGLDM 近傍依存行列](https://magome-laboratory.github.io/radiomics-site/radiomics_ngldm.html) | 近傍依存に基づく 17特徴量 |

## 特徴

- **触って学べる**: 画像パターン（ノイズ・縞・グラデーションなど）を切り替えると、そのページの特徴量がブラウザ内で再計算されます（IVH曲線下面積だけは解説のみ）
- **PyRadiomicsの列名から引ける**: `original_glszm_SmallAreaEmphasis` のような列名を貼り付けると、日本語名と意味がわかります
- **計算を公開検証**: 172特徴量のうち165種が、IBSIデジタルファントムの参照値と有効数字3桁で一致します（例外：局所強度2種は2D近似、OMBB・MVEEの密度4種とIVH曲線下面積はIBSIに参照値なし）。CTファントムでの照合は未実施のため、IBSIが定める「準拠ソフトウェア」には該当しません
- **計算に外部ライブラリ不使用**: 特徴量の計算は自前の JavaScript（`ibsi_engine.js`・`ibsi_morph3d.js`）です（数式の表示のみ MathJax を使用）

## 引用・利用について

本サイトの内容（文章・図・プログラム）は、[クリエイティブ・コモンズ 表示 4.0 国際（CC BY 4.0）](https://creativecommons.org/licenses/by/4.0/deed.ja) で公開しています。
出典とライセンス名（CC BY 4.0）を示せば、授業・講習会・発表・論文・資料などに、商用の場合も含めて自由に使えます。変更した場合は、その旨も書いてください。

出典の書き方の例：

> 駒澤大学 馬込研究室「Radiomics大全」 https://magome-laboratory.github.io/radiomics-site/ （[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)）

次のものは馬込研究室の著作物ではありません。

- 特徴量の定義と参照値：Zwanenburg ほか [IBSI リファレンスマニュアル](https://ibsi.readthedocs.io/en/latest/)（CC BY 4.0）
- デジタルファントム：[IBSI のデータ](https://github.com/theibsi/data_sets/tree/master/ibsi_1_digital_phantom)（設計：Alex Zwanenburg、CC BY 4.0。ROIの外は0に変更）
- `ibsi_morph3d.js` の marching cubes の表：Cory Gene Bloyd の [marchingsource.cpp](https://paulbourke.net/geometry/polygonise/marchingsource.cpp)（パブリックドメイン）と同じ表。方法は Lorensen・Cline（1987）

内容の誤りを見つけた場合は Issue でお知らせください。

© Magome Laboratory, Komazawa University
