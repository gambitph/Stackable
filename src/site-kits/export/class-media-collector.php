<?php
/**
 * Media collection and URL localization for Site Kit exports.
 *
 * @package Stackable
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! class_exists( 'Stackable_Site_Kit_Media_Collector' ) ) {
	class Stackable_Site_Kit_Media_Collector {

		private $media = array();
		private $files = array();
		private $attachment_ids = array();
		private $file_urls = array();
		private $warnings = array();

		public function reset() {
			$this->media = array();
			$this->files = array();
			$this->attachment_ids = array();
			$this->file_urls = array();
			$this->warnings = array();
		}

		/**
		 * Replace local attachment URLs in a string with package paths.
		 *
		 * @param string $content Content to localize.
		 * @return string
		 */
		public function localize_content( $content ) {
			if ( ! is_string( $content ) || '' === $content ) {
				return $content;
			}

			$uploads = wp_get_upload_dir();
			$pattern = '#https?://[^\s"\'<>\\)]+#i';
			$matches = array();
			if ( ! empty( $uploads['baseurl'] ) && preg_match_all( $pattern, $content, $matches ) ) {
				foreach ( array_unique( $matches[0] ) as $url ) {
					$clean_url = strtok( $url, '?#' );
					if ( 0 !== strpos( $clean_url, $uploads['baseurl'] . '/' ) ) {
						continue;
					}

					$attachment_id = attachment_url_to_postid( $clean_url );
					if ( ! $attachment_id ) {
						$full_size_url = preg_replace( '/-(?:\d+x\d+|scaled)(?=\.[a-z0-9]+$)/i', '', $clean_url );
						if ( $full_size_url !== $clean_url ) {
							$attachment_id = attachment_url_to_postid( $full_size_url );
						}
					}
					if ( ! $attachment_id ) {
						$font_path = $this->register_font_url( $clean_url );
						if ( is_string( $font_path ) ) {
							$content = str_replace( $url, $font_path, $content );
							continue;
						}
						if ( null === $font_path ) {
							continue;
						}
						$this->warnings[] = $this->warning( 'missing_media', '/', 'A local upload URL could not be matched to an attachment: ' . $clean_url );
						continue;
					}

					$media_id = $this->register_attachment( $attachment_id );
					if ( $media_id && isset( $this->attachment_ids[ $attachment_id ]['path'] ) ) {
						$content = str_replace( $url, $this->attachment_ids[ $attachment_id ]['path'], $content );
					}
				}
			}

			return $this->localize_attachment_ids( $content );
		}

		/**
		 * Recursively localize media URLs in portable data.
		 *
		 * @param mixed $value Value to localize.
		 * @return mixed
		 */
		public function localize_value( $value ) {
			if ( is_string( $value ) ) {
				return $this->localize_content( $value );
			}

			if ( is_array( $value ) ) {
				foreach ( $value as $key => $item ) {
					$value[ $key ] = $this->localize_value( $item );
				}
				return $value;
			}

			if ( is_object( $value ) ) {
				return (object) $this->localize_value( get_object_vars( $value ) );
			}

			return $value;
		}

		public function localize_block_attributes( $block_name, $attributes ) {
			if ( ! is_array( $attributes ) ) {
				return $attributes;
			}
			$tokens = array();
			foreach ( $attributes as $name => $value ) {
				$split = $this->split_attachment_value( $value, $name, $block_name );
				if ( $split['has_token'] ) {
					$tokens[ $name ] = $split['token'];
					if ( $split['has_value'] ) {
						$attributes[ $name ] = $split['value'];
					} else {
						unset( $attributes[ $name ] );
					}
				}
			}
			if ( $tokens ) {
				$attributes['stkSiteKitMediaIds'] = $tokens;
			}
			return $this->localize_value( $attributes );
		}

		/**
		 * Add an attachment to the package manifest.
		 *
		 * @param int $attachment_id Attachment post ID.
		 * @return string|null Stable package media ID.
		 */
		public function register_attachment( $attachment_id ) {
			$attachment_id = (int) $attachment_id;
			if ( isset( $this->attachment_ids[ $attachment_id ] ) ) {
				return $this->attachment_ids[ $attachment_id ]['id'];
			}

			$source = get_attached_file( $attachment_id, true );
			if ( ! $source || ! is_file( $source ) || ! is_readable( $source ) ) {
				$this->warnings[] = $this->warning( 'missing_media', '/media', 'An attachment file is missing or unreadable: ' . $attachment_id );
				return null;
			}

			$mime_type = get_post_mime_type( $attachment_id );
			$allowed_mimes = get_allowed_mime_types();
			if ( ! $mime_type || ! in_array( $mime_type, $allowed_mimes, true ) ) {
				$this->warnings[] = $this->warning( 'unsupported_media', '/media', 'An attachment uses an unsupported media type: ' . $attachment_id );
				return null;
			}

			$source_filename = sanitize_file_name( wp_basename( $source ) );
			$extension = strtolower( pathinfo( $source_filename, PATHINFO_EXTENSION ) );
			$stem = Stackable_Site_Kit_Portable_Data::slug( pathinfo( $source_filename, PATHINFO_FILENAME ), 'media-' . $attachment_id );
			$filename = $stem . ( $extension ? '.' . preg_replace( '/[^a-z0-9]+/', '', $extension ) : '' );
			$package_path = $this->unique_package_path( 'assets/' . $filename );
			$media_id = $this->unique_media_id( $stem );
			$attachment = get_post( $attachment_id );

			$entry = array(
				'id' => $media_id,
				'path' => $package_path,
				'mimeType' => $mime_type,
				'title' => $attachment ? (string) $attachment->post_title : '',
				'alt' => (string) get_post_meta( $attachment_id, '_wp_attachment_image_alt', true ),
				'caption' => $attachment ? (string) $attachment->post_excerpt : '',
			);

			$this->attachment_ids[ $attachment_id ] = array(
				'id' => $media_id,
				'path' => $package_path,
			);
			$this->media[] = $entry;
			$this->files[ $package_path ] = $source;

			return $media_id;
		}

		/**
		 * Add a WordPress Font Library file to the package manifest.
		 *
		 * @param string $url Absolute local font URL.
		 * @return string|false|null Package path, false when not a Font Library URL, or null after a font-specific warning.
		 */
		private function register_font_url( $url ) {
			if ( ! function_exists( 'wp_get_font_dir' ) || ! class_exists( 'WP_Font_Utils' ) || ! method_exists( 'WP_Font_Utils', 'get_allowed_font_mime_types' ) ) {
				return false;
			}

			$font_directory = wp_get_font_dir();
			$base_url = ! empty( $font_directory['baseurl'] ) ? untrailingslashit( $font_directory['baseurl'] ) : '';
			$base_directory = ! empty( $font_directory['basedir'] ) ? untrailingslashit( $font_directory['basedir'] ) : '';
			if ( ! $base_url || ! $base_directory || 0 !== strpos( $url, $base_url . '/' ) ) {
				return false;
			}

			if ( isset( $this->file_urls[ $url ] ) ) {
				return $this->file_urls[ $url ];
			}

			$relative_path = rawurldecode( substr( $url, strlen( $base_url ) + 1 ) );
			$relative_path = str_replace( '\\', '/', $relative_path );
			if ( '' === $relative_path || preg_match( '#(?:^|/)\.\.(?:/|$)#', $relative_path ) ) {
				$this->warnings[] = $this->warning( 'invalid_media_path', '/media', 'A Font Library file uses an unsafe path: ' . $url );
				return null;
			}

			$source = $base_directory . '/' . ltrim( $relative_path, '/' );
			$real_base = realpath( $base_directory );
			$real_source = realpath( $source );
			if ( ! $real_base || ! $real_source || ! is_file( $real_source ) || ! is_readable( $real_source ) || 0 !== strpos( $real_source, $real_base . DIRECTORY_SEPARATOR ) ) {
				$this->warnings[] = $this->warning( 'missing_media', '/media', 'A Font Library file is missing or unreadable: ' . $url );
				return null;
			}

			$source_filename = sanitize_file_name( wp_basename( $real_source ) );
			$extension = strtolower( pathinfo( $source_filename, PATHINFO_EXTENSION ) );
			$font_mimes = WP_Font_Utils::get_allowed_font_mime_types();
			if ( empty( $font_mimes[ $extension ] ) ) {
				$this->warnings[] = $this->warning( 'unsupported_media', '/media', 'A Font Library file uses an unsupported type: ' . $url );
				return null;
			}

			$stem = Stackable_Site_Kit_Portable_Data::slug( pathinfo( $source_filename, PATHINFO_FILENAME ), 'font' );
			$filename = $stem . '.' . $extension;
			$package_path = $this->unique_package_path( 'assets/fonts/' . $filename );
			$media_id = $this->unique_media_id( $stem );
			$this->media[] = array(
				'id' => $media_id,
				'path' => $package_path,
				'mimeType' => $font_mimes[ $extension ],
				'title' => pathinfo( $source_filename, PATHINFO_FILENAME ),
				'alt' => '',
				'caption' => '',
			);
			$this->files[ $package_path ] = $real_source;
			$this->file_urls[ $url ] = $package_path;

			return $package_path;
		}

		public function collect() {
			return $this->media;
		}

		public function get_files() {
			return $this->files;
		}

		public function get_warnings() {
			return $this->warnings;
		}

		private function localize_attachment_ids( $content ) {
			if ( ! function_exists( 'parse_blocks' ) || ! function_exists( 'serialize_blocks' ) ) {
				return $content;
			}
			$blocks = parse_blocks( $content );
			$this->rewrite_attachment_ids( $blocks );
			return serialize_blocks( $blocks );
		}

		private function rewrite_attachment_ids( &$blocks ) {
			foreach ( $blocks as &$block ) {
				$tokens = array();
				foreach ( isset( $block['attrs'] ) ? $block['attrs'] : array() as $name => $value ) {
					$split = $this->split_attachment_value( $value, $name, isset( $block['blockName'] ) ? $block['blockName'] : '' );
					if ( $split['has_token'] ) {
						$tokens[ $name ] = $split['token'];
						if ( $split['has_value'] ) {
							$block['attrs'][ $name ] = $split['value'];
						} else {
							unset( $block['attrs'][ $name ] );
						}
					}
				}
				if ( $tokens ) {
					$block['attrs']['stkSiteKitMediaIds'] = $tokens;
				}
				if ( ! empty( $block['innerBlocks'] ) ) {
					$this->rewrite_attachment_ids( $block['innerBlocks'] );
				}
			}
			unset( $block );
		}

		private function split_attachment_value( $value, $name, $block_name = '', $media_context = '' ) {
			$is_id = 'id' === $media_context || ( ! $media_context && $this->is_attachment_attribute( $block_name, $name, false ) );
			$is_ids = ! $media_context && $this->is_attachment_attribute( $block_name, $name, true );

			if ( $is_id && ( is_int( $value ) || ( is_string( $value ) && ctype_digit( $value ) ) ) ) {
				$attachment_id = (int) $value;
				if ( 'attachment' === get_post_type( $attachment_id ) ) {
					$this->register_attachment( $attachment_id );
				}
				if ( isset( $this->attachment_ids[ $attachment_id ] ) ) {
					return array(
						'has_token' => true,
						'token' => $this->attachment_ids[ $attachment_id ]['id'],
						'has_value' => false,
						'value' => null,
					);
				}
			}

			if ( ! is_array( $value ) ) {
				return array(
					'has_token' => false,
					'token' => null,
					'has_value' => true,
					'value' => $value,
				);
			}

			$portable = array();
			$remaining = array();
			foreach ( $value as $key => $item ) {
				$child_name = is_string( $key ) ? $key : '';
				$child_context = '';
				if ( $is_ids || 'ids' === $media_context ) {
					$child_context = is_array( $item ) ? 'object' : 'id';
				} elseif ( 'object' === $media_context || in_array( $name, array( 'image', 'images', 'media' ), true ) ) {
					if ( $this->is_attachment_member( $child_name, false ) ) {
						$child_context = 'id';
					} elseif ( $this->is_attachment_member( $child_name, true ) ) {
						$child_context = 'ids';
					} elseif ( is_int( $key ) && is_array( $item ) ) {
						$child_context = 'object';
					}
				}
				$split = $this->split_attachment_value( $item, $child_name, $block_name, $child_context );
				if ( $split['has_token'] ) {
					$portable[ $key ] = $split['token'];
				}
				if ( $split['has_value'] ) {
					$remaining[ $key ] = $split['value'];
				}
			}
			if ( ! $portable ) {
				return array(
					'has_token' => false,
					'token' => null,
					'has_value' => true,
					'value' => $value,
				);
			}
			return array(
				'has_token' => (bool) $portable,
				'token' => $portable,
				'has_value' => (bool) $remaining,
				'value' => $remaining,
			);
		}

		private function is_attachment_member( $name, $multiple ) {
			if ( ! is_string( $name ) || '' === $name ) {
				return false;
			}
			return $multiple
				? 1 === preg_match( '/(?:^|media|image)I[dD]s$/', $name ) || 'ids' === $name
				: 1 === preg_match( '/(?:^|media|image)I[dD]$/', $name ) || 'id' === $name;
		}

		private function is_attachment_attribute( $block_name, $name, $multiple ) {
			$core = array(
				'core/audio' => array( 'id' ),
				'core/cover' => array( 'id' ),
				'core/file' => array( 'id' ),
				'core/gallery' => array( 'ids', 'images' ),
				'core/image' => array( 'id' ),
				'core/media-text' => array( 'mediaId' ),
				'core/video' => array( 'id' ),
			);
			if ( isset( $core[ $block_name ] ) && in_array( $name, $core[ $block_name ], true ) ) {
				return $multiple ? in_array( $name, array( 'ids', 'images' ), true ) : ! in_array( $name, array( 'ids', 'images' ), true );
			}
			if ( false !== strpos( $block_name, '/' ) && 0 !== strpos( $block_name, 'stackable/' ) ) {
				return false;
			}
			return $multiple
				? 1 === preg_match( '/(?:media|image)I[dD]s$/', $name )
				: 1 === preg_match( '/(?:media|image)I[dD]$/', $name );
		}

		private function unique_package_path( $path ) {
			$candidate = $path;
			$extension = pathinfo( $path, PATHINFO_EXTENSION );
			$stem = substr( $path, 0, -1 * ( strlen( $extension ) + 1 ) );
			$suffix = 2;
			while ( isset( $this->files[ $candidate ] ) ) {
				$candidate = $stem . '-' . $suffix . '.' . $extension;
				++$suffix;
			}
			return $candidate;
		}

		private function unique_media_id( $media_id ) {
			$media_id = $media_id ? $media_id : 'media';
			$candidate = $media_id;
			$existing_ids = wp_list_pluck( $this->media, 'id' );
			$suffix = 2;
			while ( in_array( $candidate, $existing_ids, true ) ) {
				$candidate = $media_id . '-' . $suffix;
				++$suffix;
			}
			return $candidate;
		}

		private function warning( $code, $path, $message ) {
			return array(
				'code' => $code,
				'path' => $path,
				'message' => $message,
			);
		}
	}
}
