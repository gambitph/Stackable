<?php
/**
 * Site Kit media import and package-reference rewriting.
 *
 * @package Stackable
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! class_exists( 'Stackable_Site_Kit_Media_Importer' ) ) {
	class Stackable_Site_Kit_Media_Importer {

		private $rollback;
		private $map = array();

		public function __construct( $rollback ) {
			$this->rollback = $rollback;
		}

		public function select( $package_data, $selected_data ) {
			$selected = array();
			foreach ( $package_data['media'] as $media ) {
				if ( $this->contains_reference( $selected_data, $media['id'], $media['path'] ) ) {
					$selected[] = $media;
				}
			}
			return $selected;
		}

		public function preflight( $package_data, $package_files, $selected_media = null ) {
			$selected_media = null === $selected_media ? $package_data['media'] : $selected_media;
			foreach ( $selected_media as $media ) {
				if ( empty( $package_files[ $media['path'] ] ) || ! is_readable( $package_files[ $media['path'] ] ) ) {
					return new WP_Error( 'site_kit_import_missing_media', __( 'A selected Site Kit media file is missing.', STACKABLE_I18N ) );
				}
				$source = $package_files[ $media['path'] ];
				$filename = sanitize_file_name( wp_basename( $media['path'] ) );
				$allowed_mimes = $this->allowed_mime_types( $media['mimeType'] );
				$filetype = $this->check_filetype_and_ext( $source, $filename, $allowed_mimes, $media['mimeType'] );
				if ( empty( $filetype['type'] ) || $filetype['type'] !== $media['mimeType'] || ! in_array( $filetype['type'], $allowed_mimes, true ) ) {
					return new WP_Error( 'site_kit_import_invalid_media', __( 'A Site Kit media file does not match its declared type.', STACKABLE_I18N ) );
				}
			}
			return true;
		}

		public function import( $package_data, $package_files, $selected_media = null ) {
			if ( ! function_exists( 'wp_generate_attachment_metadata' ) && file_exists( ABSPATH . 'wp-admin/includes/image.php' ) ) {
				require_once ABSPATH . 'wp-admin/includes/image.php';
			}

			$selected_media = null === $selected_media ? $package_data['media'] : $selected_media;
			foreach ( $selected_media as $media ) {
				$source = $package_files[ $media['path'] ];
				$source_hash = hash_file( 'sha256', $source );
				if ( false === $source_hash ) {
					return new WP_Error( 'site_kit_import_missing_media', __( 'A selected Site Kit media file could not be read.', STACKABLE_I18N ) );
				}
				$existing = $this->find_attachment( $package_data['slug'], $media['id'], $source_hash );
				if ( $existing ) {
					$this->map[ $media['id'] ] = array(
						'id' => $existing,
						'url' => wp_get_attachment_url( $existing ),
						'path' => $media['path'],
					);
					continue;
				}

				$filename = sanitize_file_name( wp_basename( $media['path'] ) );
				$allowed_mimes = $this->allowed_mime_types( $media['mimeType'] );
				$filetype = $this->check_filetype_and_ext( $source, $filename, $allowed_mimes, $media['mimeType'] );
				if ( empty( $filetype['type'] ) || $filetype['type'] !== $media['mimeType'] || ! in_array( $filetype['type'], $allowed_mimes, true ) ) {
					return new WP_Error( 'site_kit_import_invalid_media', __( 'A Site Kit media file does not match its declared type.', STACKABLE_I18N ) );
				}

				$contents = file_get_contents( $source );
				if ( false === $contents ) {
					return new WP_Error( 'site_kit_import_missing_media', __( 'A selected Site Kit media file could not be read.', STACKABLE_I18N ) );
				}
				$font_upload = $this->is_font_mime( $media['mimeType'] );
				if ( $font_upload ) {
					add_filter( 'upload_mimes', array( 'WP_Font_Utils', 'get_allowed_font_mime_types' ) );
				}
				try {
					$upload = wp_upload_bits( $filename, null, $contents );
				} finally {
					if ( $font_upload ) {
						remove_filter( 'upload_mimes', array( 'WP_Font_Utils', 'get_allowed_font_mime_types' ) );
					}
				}
				if ( ! empty( $upload['error'] ) ) {
					return new WP_Error( 'site_kit_import_media_upload_failed', $upload['error'] );
				}
				$uploaded_hash = is_file( $upload['file'] ) ? hash_file( 'sha256', $upload['file'] ) : false;
				if ( ! $uploaded_hash || ! hash_equals( $source_hash, $uploaded_hash ) || filesize( $upload['file'] ) !== strlen( $contents ) ) {
					wp_delete_file( $upload['file'] );
					return new WP_Error( 'site_kit_import_media_upload_failed', __( 'A Site Kit media file was not written completely.', STACKABLE_I18N ) );
				}

				$attachment_id = wp_insert_attachment(
					array(
						'post_mime_type' => $filetype['type'],
						'post_title' => $media['title'],
						'post_excerpt' => $media['caption'],
						'post_status' => 'inherit',
					),
					$upload['file'],
					0,
					true
				);
				if ( is_wp_error( $attachment_id ) ) {
					wp_delete_file( $upload['file'] );
					return $attachment_id;
				}

				$this->rollback->record_new_attachment( $attachment_id );
				update_post_meta( $attachment_id, '_wp_attachment_image_alt', $media['alt'] );
				update_post_meta( $attachment_id, 'stk_site_kit', $package_data['slug'] );
				update_post_meta( $attachment_id, 'stk_site_kit_media', $media['id'] );
				update_post_meta( $attachment_id, '_stk_site_kit_media_hash', $source_hash );
				if ( function_exists( 'wp_generate_attachment_metadata' ) ) {
					$metadata = wp_generate_attachment_metadata( $attachment_id, $upload['file'] );
					if ( $metadata ) {
						wp_update_attachment_metadata( $attachment_id, $metadata );
					}
				}
				$this->map[ $media['id'] ] = array(
					'id' => $attachment_id,
					'url' => $upload['url'],
					'path' => $media['path'],
				);
			}

			return $this->map;
		}

		public function rewrite_value( $value ) {
			if ( is_string( $value ) ) {
				$entries = array_values( $this->map );
				usort( $entries, function( $left, $right ) {
					return strlen( $right['path'] ) - strlen( $left['path'] );
				} );
				foreach ( $entries as $entry ) {
					$value = str_replace( $entry['path'], $entry['url'], $value );
				}
				return $value;
			}
			if ( is_array( $value ) ) {
				if ( isset( $value['stkSiteKitMediaIds'] ) && is_array( $value['stkSiteKitMediaIds'] ) ) {
					foreach ( $value['stkSiteKitMediaIds'] as $name => $portable ) {
						$current = array_key_exists( $name, $value ) ? $value[ $name ] : null;
						$value[ $name ] = $this->restore_attachment_value( $portable, $current );
					}
					unset( $value['stkSiteKitMediaIds'] );
				}
				foreach ( $value as $key => $item ) {
					$value[ $key ] = $this->rewrite_value( $item );
				}
			}
			return $value;
		}

		public function rewrite_content( $content ) {
			if ( function_exists( 'parse_blocks' ) && function_exists( 'serialize_blocks' ) ) {
				$blocks = parse_blocks( $content );
				$this->restore_attachment_ids( $blocks );
				$content = serialize_blocks( $blocks );
			}
			return $this->rewrite_value( $content );
		}

		public function attachment_id( $media_id ) {
			return isset( $this->map[ $media_id ] ) ? (int) $this->map[ $media_id ]['id'] : 0;
		}

		public function count() {
			return count( $this->map );
		}

		private function allowed_mime_types( $declared_mime ) {
			$allowed_mimes = get_allowed_mime_types();
			if ( $this->is_font_mime( $declared_mime ) ) {
				$allowed_mimes = array_merge( $allowed_mimes, WP_Font_Utils::get_allowed_font_mime_types() );
			}
			return $allowed_mimes;
		}

		private function check_filetype_and_ext( $source, $filename, $allowed_mimes, $declared_mime ) {
			$font_file = $this->is_font_mime( $declared_mime );
			if ( $font_file ) {
				add_filter( 'upload_mimes', array( 'WP_Font_Utils', 'get_allowed_font_mime_types' ) );
			}
			try {
				return wp_check_filetype_and_ext( $source, $filename, $allowed_mimes );
			} finally {
				if ( $font_file ) {
					remove_filter( 'upload_mimes', array( 'WP_Font_Utils', 'get_allowed_font_mime_types' ) );
				}
			}
		}

		private function is_font_mime( $mime_type ) {
			return class_exists( 'WP_Font_Utils' )
				&& method_exists( 'WP_Font_Utils', 'get_allowed_font_mime_types' )
				&& in_array( $mime_type, WP_Font_Utils::get_allowed_font_mime_types(), true );
		}

		private function find_attachment( $kit_slug, $media_id, $source_hash ) {
			$posts = get_posts(
				array(
					'post_type' => 'attachment',
					'post_status' => 'inherit',
					'posts_per_page' => -1,
					'fields' => 'ids',
					'meta_query' => array(
						array( 'key' => 'stk_site_kit', 'value' => $kit_slug ),
						array( 'key' => 'stk_site_kit_media', 'value' => $media_id ),
					),
				)
			);
			if ( ! $posts ) {
				return 0;
			}
			foreach ( $posts as $post_id ) {
				$attachment_id = (int) $post_id;
				$path = get_attached_file( $attachment_id, true );
				if ( ! $path || ! is_readable( $path ) ) {
					continue;
				}
				$stored_hash = get_post_meta( $attachment_id, '_stk_site_kit_media_hash', true );
				if ( ! $stored_hash ) {
					$stored_hash = hash_file( 'sha256', $path );
					if ( $stored_hash ) {
						update_post_meta( $attachment_id, '_stk_site_kit_media_hash', $stored_hash );
					}
				}
				if ( is_string( $stored_hash ) && hash_equals( $source_hash, $stored_hash ) ) {
					return $attachment_id;
				}
			}
			return 0;
		}

		private function restore_attachment_ids( &$blocks ) {
			foreach ( $blocks as &$block ) {
				if ( ! empty( $block['attrs']['stkSiteKitMediaIds'] ) && is_array( $block['attrs']['stkSiteKitMediaIds'] ) ) {
					foreach ( $block['attrs']['stkSiteKitMediaIds'] as $name => $portable ) {
						$current = array_key_exists( $name, $block['attrs'] ) ? $block['attrs'][ $name ] : null;
						$block['attrs'][ $name ] = $this->restore_attachment_value( $portable, $current );
					}
					unset( $block['attrs']['stkSiteKitMediaIds'] );
				}
				if ( ! empty( $block['innerBlocks'] ) ) {
					$this->restore_attachment_ids( $block['innerBlocks'] );
				}
			}
			unset( $block );
		}

		private function restore_attachment_value( $value, $current = null ) {
			if ( is_string( $value ) && isset( $this->map[ $value ] ) ) {
				return $this->map[ $value ]['id'];
			}
			if ( is_array( $value ) ) {
				$current = is_array( $current ) ? $current : array();
				foreach ( $value as $key => $item ) {
					$existing = array_key_exists( $key, $current ) ? $current[ $key ] : null;
					$current[ $key ] = $this->restore_attachment_value( $item, $existing );
				}
				return $current;
			}
			return $value;
		}

		private function contains_reference( $value, $media_id, $media_path, $is_media_id = false ) {
			if ( is_string( $value ) ) {
				if ( ( $is_media_id && $value === $media_id ) || false !== strpos( $value, $media_path ) ) {
					return true;
				}
				if ( false !== strpos( $value, 'stkSiteKitMediaIds' ) && function_exists( 'parse_blocks' ) ) {
					foreach ( parse_blocks( $value ) as $block ) {
						if ( ! empty( $block['attrs']['stkSiteKitMediaIds'] ) && $this->contains_reference( $block['attrs']['stkSiteKitMediaIds'], $media_id, $media_path, true ) ) {
							return true;
						}
						if ( ! empty( $block['innerBlocks'] ) && $this->contains_reference( $block['innerBlocks'], $media_id, $media_path ) ) {
							return true;
						}
					}
				}
				return false;
			}
			if ( is_array( $value ) ) {
				foreach ( $value as $key => $item ) {
					$child_is_media_id = $is_media_id || 'featuredMedia' === $key || 'stkSiteKitMediaIds' === $key;
					if ( $this->contains_reference( $item, $media_id, $media_path, $child_is_media_id ) ) {
						return true;
					}
				}
			}
			return false;
		}
	}
}
