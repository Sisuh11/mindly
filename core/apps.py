from django.apps import AppConfig


class CoreConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'core'

    def ready(self):
        from django.db.models.signals import post_save
        from django.contrib.auth.models import User
        from .models import PerfilUsuario

        def criar_perfil_usuario(sender, instance, created, **kwargs):
            if created:
                PerfilUsuario.objects.create(usuario=instance)

        post_save.connect(criar_perfil_usuario, sender=User)
    verbose_name = 'Mindly Core'
